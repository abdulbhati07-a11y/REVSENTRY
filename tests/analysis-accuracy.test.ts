import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanupTempDirs, mockFetch, resetEnv } from './helpers/support';
import { detectDrops } from '@/lib/server/detection';
import { dayKey } from '@/lib/server/dates';
import type { MetricPoint, Store } from '@/lib/server/types';

afterAll(cleanupTempDirs);
afterEach(() => vi.useRealTimers());
beforeEach(() => {
  resetEnv({ NODE_ENV: 'test' });
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-11-30T09:00:00Z'));
});
const store = (): Store => ({ id: 'accuracy', userId: 'owner', shopDomain: 'accuracy.myshopify.com', accessToken: 'test-only', dropThresholdPct: 12 });
const paid = (extra = {}) => ({ created_at: '2026-11-29T10:00:00Z', total_price: '100.00', currency: 'USD', financial_status: 'paid', ...extra });
async function ingest(orders: unknown[], timezone = 'UTC', currency = 'USD') {
  mockFetch((url) => ({ body: url.includes('shop.json') ? { shop: { currency, iana_timezone: timezone } } : { orders } }));
  const db = await import('@/lib/server/db');
  const s = store();
  await db.upsertStore(s);
  await (await import('@/lib/server/shopify')).ingestOrders(s, 10);
  return { points: await db.getMetrics(s.id), s, db };
}
const week = (): MetricPoint[] => Array.from({ length: 7 }, (_, i) => ({ date: `2026-11-${23 + i}`, revenue: 1000, orders: 10, refunds: 0, refundAmount: 0 }));

describe('daily analysis regressions', () => {
  it('does not compare unfinished today with completed baseline days', () => {
    expect(detectDrops([...week(), { date: '2026-11-30', revenue: 100, orders: 1, refunds: 0, refundAmount: 0 }])).toEqual([]);
  });
  it('excludes the current day in the store timezone, including across midnight', () => {
    const points = week();
    points[6].revenue = 100;
    expect(detectDrops(points, 12, { now: new Date('2026-11-30T02:00:00Z'), timeZone: 'America/Los_Angeles' })).toEqual([]);
    expect(dayKey(new Date('2026-11-30T02:00:00Z'), 'America/Los_Angeles')).toBe('2026-11-29');
  });
  it('persists zero-order days and detects a complete sales stop', async () => {
    const { points } = await ingest(Array.from({ length: 7 }, (_, i) => paid({ created_at: `2026-11-${22 + i}T10:00:00Z` })));
    expect(points.find((p) => p.date === '2026-11-29')).toMatchObject({ orders: 0, revenue: 0 });
    expect(detectDrops(points, 12, { requireFresh: true })).toContainEqual(expect.objectContaining({ metric: 'revenue', deltaPct: -100 }));
  });
  it('does not turn a historical drop into a fresh alert', () => {
    const points = week().slice(0, -1); points[5].revenue = 100;
    expect(detectDrops(points, 12, { requireFresh: true })).toEqual([]);
  });
  it('does not manufacture conversion from Shopify orders and GA4 sessions', () => {
    const points = week().map((p, i) => ({ ...p, sessions: 1000, orders: i === 6 ? 1 : 10 }));
    expect(detectDrops(points).find((s) => s.metric === 'conversion')).toBeUndefined();
  });
  it('does not reuse an older conversion reading when the latest day lacks it', () => {
    const points = week().map((p, i) => ({ ...p, sessions: 1000, conversionRate: i < 5 ? 3 : i === 5 ? 1 : undefined }));
    expect(detectDrops(points).find((s) => s.metric === 'conversion')).toBeUndefined();
  });
  it('detects a Meta spend spike using real spend readings', () => {
    expect(detectDrops(week().map((p, i) => ({ ...p, adSpend: i === 6 ? 150 : 100 })))).toContainEqual(expect.objectContaining({ metric: 'adSpend', deltaPct: 50 }));
  });
});

describe('Shopify monetary reconciliation', () => {
  it('excludes test, cancelled, pending, authorized and partially paid orders', async () => {
    const { points } = await ingest([paid(), paid({ test: true }), paid({ cancelled_at: '2026-11-29T11:00:00Z' }), ...['pending', 'authorized', 'partially_paid', 'voided'].map((financial_status) => paid({ financial_status }))]);
    expect(points.find((p) => p.date === '2026-11-29')).toMatchObject({ orders: 1, revenue: 100 });
  });
  it('subtracts only successful refund transactions, on their reporting date', async () => {
    const { points } = await ingest([paid({ created_at: '2026-11-28T10:00:00Z', financial_status: 'partially_refunded', refunds: [{ created_at: '2026-11-29T11:00:00Z', transactions: [
      { amount: '20.00', currency: 'USD', kind: 'refund', status: 'success' },
      { amount: '50.00', currency: 'USD', kind: 'refund', status: 'failure' },
      { amount: '10.00', currency: 'USD', kind: 'sale', status: 'success' },
    ] }] })]);
    expect(points.find((p) => p.date === '2026-11-28')?.revenue).toBe(100);
    expect(points.find((p) => p.date === '2026-11-29')).toMatchObject({ revenue: -20, refundAmount: 20, refunds: 1 });
  });
  it('includes a recent refund against an older order outside the reporting window', async () => {
    const { points } = await ingest([paid({ created_at: '2026-11-01T10:00:00Z', financial_status: 'refunded', refunds: [{ created_at: '2026-11-29T10:00:00Z', transactions: [{ amount: '100', currency: 'USD', kind: 'refund', status: 'success' }] }] })]);
    expect(points.find((p) => p.date === '2026-11-29')?.revenue).toBe(-100);
    expect(points).toHaveLength(11);
  });
  it('uses shop money instead of presentment money', async () => {
    const { points } = await ingest([paid({ currency: 'EUR', total_price: '90', total_price_set: { shop_money: { amount: '100', currency_code: 'USD' } } })]);
    expect(points.find((p) => p.date === '2026-11-29')?.revenue).toBe(100);
  });
  it('rejects mixed currencies instead of adding incompatible amounts', async () => {
    await expect(ingest([paid({ currency: 'EUR' })])).rejects.toThrow(/currency/);
  });
  it('assigns dates using the shop timezone rather than slicing timestamps', async () => {
    const { points } = await ingest([paid({ created_at: '2026-11-29T23:30:00-08:00' })], 'Asia/Karachi');
    expect(points.find((p) => p.date === '2026-11-30')?.orders).toBe(1);
    expect(points.find((p) => p.date === '2026-11-29')?.orders).toBe(0);
  });
  it('keeps optional readings unavailable and records a successful sync', async () => {
    const { points, s, db } = await ingest([]);
    expect(points.every((p) => p.sessions === undefined && p.adSpend === undefined)).toBe(true);
    expect(await db.findStoreById(s.id)).toMatchObject({ currency: 'USD', timeZone: 'UTC', lastSyncedAt: '2026-11-30T09:00:00.000Z' });
  });
  it('does not write zero readings after a failed page', async () => {
    const db = await import('@/lib/server/db');
    await db.upsertStore(store());
    mockFetch((url) => url.includes('shop.json') ? { body: { shop: { currency: 'USD', iana_timezone: 'UTC' } } } : { status: 429 });
    await expect((await import('@/lib/server/shopify')).ingestOrders(store())).rejects.toThrow(/429/);
    expect(await db.getMetrics(store().id)).toEqual([]);
  });
  it('does not treat a malformed order response as a store with no orders', async () => {
    const db = await import('@/lib/server/db');
    await db.upsertStore(store());
    mockFetch((url) => ({ body: url.includes('shop.json') ? { shop: { currency: 'USD', iana_timezone: 'UTC' } } : {} }));
    await expect((await import('@/lib/server/shopify')).ingestOrders(store())).rejects.toThrow(/Invalid Shopify orders response/);
    expect(await db.getMetrics(store().id)).toEqual([]);
  });
  it('formats the store currency and never presents stale history as live', async () => {
    const { db, s } = await ingest([paid({ currency: 'PKR' })], 'UTC', 'PKR');
    const dashboard = await (await import('@/lib/server/metrics')).computeDashboard(s, 'Test');
    expect(dashboard.metrics[0].value).toContain('PKR');
    expect(dashboard.metrics[0].delta).toBe('—');
    await db.updateStore(s.id, { syncError: 'sync failed' });
    const stale = await (await import('@/lib/server/metrics')).computeDashboard((await db.findStoreById(s.id))!, 'Test');
    expect(stale.live).toBe(false);
    expect(stale.statusLine[0].value).toBe('SYNC REQUIRED');
  });
});
