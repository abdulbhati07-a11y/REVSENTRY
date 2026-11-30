/**
 * Shopify order pagination (lib/server/shopify.ts → ingestOrders).
 *
 * Shopify caps a REST list at 250 orders and continues via an opaque
 * `page_info` cursor in the `Link` header. Before this change ingestOrders read
 * a single page, so any store with more than 250 orders in the 45-day window
 * was silently truncated — baselines and alerts computed on partial data.
 *
 * Every response here is fabricated and served through mockFetch; nothing
 * reaches the real Shopify Admin API.
 */

import { afterAll, describe, expect, it } from 'vitest';
import type { MetricPoint, Store } from '@/lib/server/types';
import { cleanupTempDirs, mockFetch, resetEnv, type MockResponse, type FetchCall } from './helpers/support';

afterAll(cleanupTempDirs);

const STORE: Store = {
  id: 's-page',
  userId: 'u-1',
  shopDomain: 'pager.myshopify.com',
  accessToken: 'shpat_test_token_not_real',
  dropThresholdPct: 12,
};

/** A day key `n` days ago, so orders fall inside the 45-day window. */
const dayAgo = (n: number) => new Date(Date.now() - n * 86400_000).toISOString().slice(0, 10);
const at = (n: number) => `${dayAgo(n)}T10:00:00.000Z`;

const order = (createdAt: string, totalPrice: string) => ({
  created_at: createdAt,
  total_price: totalPrice, financial_status: 'paid', currency: 'USD',
});

/** Build a Shopify-shaped Link header carrying a next and/or previous cursor. */
function link(params: { next?: string; previous?: string }): string {
  return [
    params.next
      ? `<https://${STORE.shopDomain}/admin/api/2026-07/orders.json?limit=250&page_info=${params.next}>; rel="next"`
      : null,
    params.previous
      ? `<https://${STORE.shopDomain}/admin/api/2026-07/orders.json?limit=250&page_info=${params.previous}>; rel="previous"`
      : null,
  ]
    .filter(Boolean)
    .join(', ');
}

/**
 * Fresh module instances bound to a fresh temp data dir, with the given fetch
 * handler installed. Returns the recorder, the ingestion entry point and the
 * repository so a test can read back what was persisted.
 */
async function boot(handler: (url: string, init: RequestInit) => MockResponse) {
  resetEnv({ NODE_ENV: 'test' });
  const calls: FetchCall[] = [];
  mockFetch((url, init) => {
    if (url.includes('shop.json')) return { body: { shop: { currency: 'USD', iana_timezone: 'UTC' } } };
    calls.push({ url, init, body: init.body });
    return handler(url, init);
  });
  const { ingestOrders } = await import('@/lib/server/shopify');
  const db = await import('@/lib/server/db');
  return { calls, ingestOrders, db };
}

/* ============================== single page =============================== */

describe('ingestOrders — single page', () => {
  it('behaves exactly as before when Shopify returns no next link', async () => {
    const { calls, ingestOrders, db } = await boot(() => ({
      body: { orders: [order(at(5), '100.00'), order(at(5), '50.00')] },
    }));

    expect(await ingestOrders(STORE)).toBe(46);

    // One request, with the original window filter — unchanged from before.
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toContain('orders.json?status=any&limit=250&updated_at_min=');

    const allPoints: MetricPoint[] = await db.getMetrics(STORE.id);
    expect(allPoints).toHaveLength(46);
    const points = allPoints.filter((p) => p.orders > 0);
    expect(points).toEqual([
      { date: dayAgo(5), revenue: 150, orders: 2, refunds: 0, refundAmount: 0 },
    ]);
  });
});

/* ============================== multi-page ================================ */

describe('ingestOrders — pagination', () => {
  it('follows the next page_info cursor and requests only limit + page_info after page one', async () => {
    const { calls, ingestOrders } = await boot((url) =>
      url.includes('page_info=PAGE2')
        ? { body: { orders: [order(at(5), '25.00')] } }
        : { body: { orders: [order(at(5), '100.00')] }, headers: { link: link({ next: 'PAGE2' }) } },
    );

    await ingestOrders(STORE);

    expect(calls).toHaveLength(2);
    // Page one keeps the window filter; the cursor request must not re-apply it.
    expect(calls[0].url).toContain('updated_at_min=');
    expect(calls[1].url).toContain('page_info=PAGE2');
    expect(calls[1].url).not.toContain('updated_at_min');
    expect(calls[1].url).not.toContain('status=any');
  });

  it('merges orders from every page into one MetricPoint per day — no duplicate rows', async () => {
    const { ingestOrders, db } = await boot((url) =>
      url.includes('page_info=PAGE2')
        ? { body: { orders: [order(at(5), '25.00'), order(at(6), '10.00')] } }
        : { body: { orders: [order(at(5), '100.00')] }, headers: { link: link({ next: 'PAGE2' }) } },
    );

    expect(await ingestOrders(STORE)).toBe(46);

    const allPoints: MetricPoint[] = await db.getMetrics(STORE.id);
    expect(allPoints).toHaveLength(46);
    const points = allPoints.filter((p) => p.orders > 0);
    // Day 5 is split across both pages and must appear once, summed to 125.
    expect(points).toHaveLength(2);
    expect(points).toEqual([
      { date: dayAgo(6), revenue: 10, orders: 1, refunds: 0, refundAmount: 0 },
      { date: dayAgo(5), revenue: 125, orders: 2, refunds: 0, refundAmount: 0 },
    ]);
  });

  it('walks a chain of pages until the final response offers no next link', async () => {
    const pages: Record<string, MockResponse> = {
      'page_info=P2': { body: { orders: [order(at(4), '2.00')] }, headers: { link: link({ next: 'P3' }) } },
      'page_info=P3': { body: { orders: [order(at(4), '3.00')] } },
    };
    const { calls, ingestOrders, db } = await boot((url) =>
      Object.entries(pages).find(([key]) => url.includes(key))?.[1] ?? {
        body: { orders: [order(at(4), '1.00')] },
        headers: { link: link({ next: 'P2' }) },
      },
    );

    expect(await ingestOrders(STORE)).toBe(46);
    expect(calls).toHaveLength(3);
    expect(calls.map((c) => c.url.includes('page_info='))).toEqual([false, true, true]);

    const allPoints: MetricPoint[] = await db.getMetrics(STORE.id);
    expect(allPoints).toHaveLength(46);
    const points = allPoints.filter((p) => p.orders > 0);
    expect(points).toEqual([
      { date: dayAgo(4), revenue: 6, orders: 3, refunds: 0, refundAmount: 0 },
    ]);
  });

  it('stops when the Link header offers only a previous page', async () => {
    const { calls, ingestOrders } = await boot(() => ({
      body: { orders: [order(at(3), '10.00')] },
      headers: { link: link({ previous: 'P1' }) },
    }));

    await ingestOrders(STORE);
    expect(calls).toHaveLength(1);
  });
});

/* ==================== malformed / repeated metadata ====================== */

describe('ingestOrders — pagination cannot loop forever', () => {
  it('stops on a malformed Link header instead of guessing at a cursor', async () => {
    const { calls, ingestOrders } = await boot(() => ({
      body: { orders: [order(at(2), '10.00')] },
      headers: { link: 'this is not a link header' },
    }));

    await ingestOrders(STORE);
    expect(calls).toHaveLength(1);
  });

  it('breaks when Shopify echoes the same cursor, rather than paging forever', async () => {
    // Every response advertises the identical cursor. Without the repeat guard
    // this is an unbounded loop; with it, the second request is the last.
    const { calls, ingestOrders } = await boot(() => ({
      body: { orders: [order(at(2), '10.00')] },
      headers: { link: link({ next: 'STUCK' }) },
    }));

    await expect(ingestOrders(STORE)).rejects.toThrow(/repeated.*cursor/);
    expect(calls).toHaveLength(2);
    expect(calls.every((c) => c.url.includes('orders.json'))).toBe(true);
  });
});

/* ============================ error handling ============================= */

describe('ingestOrders — error handling', () => {
  it('still rejects when the Admin API answers non-2xx', async () => {
    const { ingestOrders } = await boot(() => ({ status: 500, body: 'boom' }));
    await expect(ingestOrders(STORE)).rejects.toThrow(/Shopify Admin API/);
  });

  it('rejects on a failed follow-up page too', async () => {
    const { ingestOrders } = await boot((url) =>
      url.includes('page_info=P2')
        ? { status: 429, body: 'rate limited' }
        : { body: { orders: [order(at(2), '5.00')] }, headers: { link: link({ next: 'P2' }) } },
    );

    await expect(ingestOrders(STORE)).rejects.toThrow(/Shopify Admin API/);
  });
});
