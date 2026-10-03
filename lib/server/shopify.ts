/**
 * Shopify OAuth + Admin API ingestion. Implemented with fetch + node:crypto
 * (no SDK). All functions assume `configured.shopify` is true; callers guard.
 */

import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from './env';
import { upsertMetrics } from './db';
import type { MetricPoint, Store } from './types';

/** Build the OAuth authorization URL to redirect a merchant to. */
export function buildInstallUrl(shop: string, state: string): string {
  const params = new URLSearchParams({
    client_id: env.shopify.apiKey!,
    scope: env.shopify.scopes,
    redirect_uri: `${env.appUrl}/api/shopify/callback`,
    state,
  });
  return `https://${shop}/admin/oauth/authorize?${params.toString()}`;
}

/** Normalize + validate a shop domain like `my-store.myshopify.com`. */
export function normalizeShop(input: string): string | null {
  const shop = input.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  return /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(shop) ? shop : null;
}

/** Verify the HMAC on an OAuth callback query string. */
export function verifyOAuthHmac(searchParams: URLSearchParams): boolean {
  const hmac = searchParams.get('hmac');
  if (!hmac) return false;
  const pairs: string[] = [];
  searchParams.forEach((value, key) => {
    if (key === 'hmac' || key === 'signature') return;
    pairs.push(`${key}=${value}`);
  });
  const message = pairs.sort().join('&');
  const digest = createHmac('sha256', env.shopify.apiSecret!).update(message).digest('hex');
  return safeEqualHex(digest, hmac);
}

/** Verify a webhook body against the X-Shopify-Hmac-Sha256 header (base64). */
export function verifyWebhookHmac(rawBody: string, headerHmac: string | null): boolean {
  if (!headerHmac) return false;
  const digest = createHmac('sha256', env.shopify.apiSecret!).update(rawBody, 'utf8').digest('base64');
  const a = Buffer.from(digest);
  const b = Buffer.from(headerHmac);
  return a.length === b.length && timingSafeEqual(a, b);
}

function safeEqualHex(a: string, b: string): boolean {
  const ba = Buffer.from(a, 'hex');
  const bb = Buffer.from(b, 'hex');
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

/** Exchange an OAuth code for a permanent offline access token. */
export async function exchangeToken(shop: string, code: string): Promise<string> {
  const res = await fetch(`https://${shop}/admin/oauth/access_token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id: env.shopify.apiKey,
      client_secret: env.shopify.apiSecret,
      code,
    }),
  });
  if (!res.ok) throw new Error(`Shopify token exchange failed: ${res.status}`);
  const json = (await res.json()) as { access_token: string };
  return json.access_token;
}

/**
 * One Admin API GET. Returns the parsed body *and* the raw `Link` header so a
 * paging caller (see `ingestOrders`) can follow the `next` cursor. Throws on any
 * non-2xx exactly as before — the header is purely additive.
 */
async function adminRest<T>(
  store: Store,
  path: string,
): Promise<{ data: T; link: string | null }> {
  const res = await fetch(
    `https://${store.shopDomain}/admin/api/${env.shopify.apiVersion}/${path}`,
    { headers: { 'X-Shopify-Access-Token': store.accessToken!, 'Content-Type': 'application/json' } },
  );
  if (!res.ok) throw new Error(`Shopify Admin API ${path} → ${res.status}`);
  return { data: (await res.json()) as T, link: res.headers?.get('link') ?? null };
}

/**
 * Pull the `page_info` cursor of the `rel="next"` link out of a Shopify `Link`
 * header, or null when there is no next page (or the header is malformed).
 *
 * Shopify's header looks like:
 *   <https://shop/admin/api/2026-07/orders.json?limit=250&page_info=abc>; rel="next", <…>; rel="previous"
 * Some responses instead carry `rel=next` as a query parameter inside the URL,
 * so both spellings are accepted. A segment that yields no page_info is skipped
 * rather than guessed at — that, plus the repeat guard in `ingestOrders`, is what
 * keeps malformed metadata from turning into an endless paging loop.
 */
export function nextPageInfo(linkHeader: string | null): string | null {
  if (!linkHeader) return null;
  for (const segment of linkHeader.split(',')) {
    const urlMatch = segment.match(/<([^>]*)>/);
    if (!urlMatch) continue;
    const rawUrl = urlMatch[1];
    const afterUrl = segment.slice(urlMatch.index! + urlMatch[0].length);
    const rel =
      rawUrl.match(/[?&]rel=([^&>]+)/)?.[1] ??
      afterUrl.match(/rel\s*=\s*"?([^";]+)"?/)?.[1] ??
      '';
    if (rel.trim() !== 'next') continue;
    const info = rawUrl.match(/[?&]page_info=([^&>]+)/)?.[1];
    if (info) return decodeURIComponent(info);
  }
  return null;
}

/** Topics REVSENTRY subscribes to. Order/refund events drive live ingestion. */
export const WEBHOOK_TOPICS = [
  'orders/create',
  'orders/updated',
  'refunds/create',
  'app/uninstalled',
] as const;

/**
 * Register REVSENTRY's webhooks on a store so Shopify pushes order/refund
 * events to /api/shopify/webhooks. Idempotent: Shopify returns 422 for a
 * topic+address that already exists, which we treat as success. Returns the
 * topics that are now subscribed. Best-effort per topic — one failure does not
 * abort the rest.
 */
export async function registerWebhooks(store: Store): Promise<string[]> {
  const address = `${env.appUrl}/api/shopify/webhooks`;
  const subscribed: string[] = [];

  for (const topic of WEBHOOK_TOPICS) {
    try {
      const res = await fetch(
        `https://${store.shopDomain}/admin/api/${env.shopify.apiVersion}/webhooks.json`,
        {
          method: 'POST',
          headers: {
            'X-Shopify-Access-Token': store.accessToken!,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ webhook: { topic, address, format: 'json' } }),
        },
      );
      // 201 created, or 422 when it already exists — both mean "subscribed".
      // Anything else is a real refusal, most often the 403 Shopify returns for
      // orders/* and refunds/* until the app is approved for protected customer
      // data. Swallowing it would leave the store silently without real-time
      // ingestion, so it is logged with the body Shopify gives us.
      if (res.ok || res.status === 422) {
        subscribed.push(topic);
      } else {
        let detail = '';
        try {
          detail = (await res.text()).slice(0, 300);
        } catch {
          // body already consumed or unreadable — the status alone is enough
        }
        console.warn(
          `[shopify] webhook ${topic} NOT registered on ${store.shopDomain}: ` +
            `${res.status} ${detail}`,
        );
      }
    } catch (err) {
      // Network hiccup. Nothing re-registers on its own — this only runs during
      // OAuth — so the failure is logged rather than dropped.
      console.warn(`[shopify] webhook ${topic} registration errored on ${store.shopDomain}:`, err);
    }
  }
  return subscribed;
}

interface ShopifyOrder {
  created_at: string;
  total_price: string;
  refunds?: { created_at: string; transactions?: { amount: string }[] }[];
}

/**
 * Pull recent orders and aggregate them into daily MetricPoints, then persist.
 * Returns the number of days ingested.
 */
/**
 * Pull recent orders and aggregate them into daily MetricPoints, then persist.
 * Returns the number of days ingested.
 *
 * Paging: Shopify caps a REST list at 250 records and hands back a `Link`
 * header carrying an opaque `page_info` cursor. We follow it until it stops
 * offering a `next`, so a store with more than 250 orders in the window is fully
 * ingested rather than silently truncated. The first request applies the window
 * filter; later ones carry only `limit` + `page_info`, because the cursor already
 * encodes the original filters (Shopify rejects combining page_info with
 * created_at_min). Every order lands in the same `byDay` map, so a day split
 * across two pages still merges into one MetricPoint — never a duplicate row.
 */
export async function ingestOrders(store: Store, days = 45): Promise<number> {
  const since = new Date(Date.now() - days * 86400_000).toISOString();

  const byDay = new Map<string, MetricPoint>();
  const bump = (date: string): MetricPoint => {
    let p = byDay.get(date);
    if (!p) {
      p = { date, revenue: 0, orders: 0, refunds: 0, refundAmount: 0 };
      byDay.set(date, p);
    }
    return p;
  };

  let path: string | null =
    `orders.json?status=any&limit=250&created_at_min=${encodeURIComponent(since)}`;
  const seenCursors = new Set<string>();

  while (path) {
    const { data, link } = await adminRest<{ orders: ShopifyOrder[] }>(store, path);

    for (const o of data.orders ?? []) {
      const day = o.created_at.slice(0, 10);
      const p = bump(day);
      p.orders += 1;
      p.revenue += parseFloat(o.total_price) || 0;
      for (const r of o.refunds ?? []) {
        const rday = (r.created_at ?? o.created_at).slice(0, 10);
        const rp = bump(rday);
        rp.refunds += 1;
        for (const t of r.transactions ?? []) rp.refundAmount += parseFloat(t.amount) || 0;
      }
    }

    const cursor = nextPageInfo(link);
    // End of list, or a cursor we have already followed — a repeated cursor means
    // stop rather than loop, so echoing metadata cannot spin forever.
    if (!cursor || seenCursors.has(cursor)) break;
    seenCursors.add(cursor);
    path = `orders.json?limit=250&page_info=${encodeURIComponent(cursor)}`;
  }

  const points = [...byDay.values()];
  if (points.length) await upsertMetrics(store.id, points);
  return points.length;
}
