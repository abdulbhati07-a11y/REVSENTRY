import { generateKeyPairSync } from 'node:crypto';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { cleanupTempDirs, mockFetch, resetEnv } from './helpers/support';
import type { MetricPoint, Store } from '@/lib/server/types';

afterAll(cleanupTempDirs);
const key = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
const store: Store = { id: 's', userId: 'u', shopDomain: 'mapped.myshopify.com', currency: 'USD', timeZone: 'UTC', dropThresholdPct: 12 };
const points = (): MetricPoint[] => ['2026-11-28', '2026-11-29'].map((date) => ({ date, revenue: 100, orders: 3, refunds: 0, refundAmount: 0 }));
const report = {
  dimensionHeaders: [{ name: 'date' }], metricHeaders: [{ name: 'sessions' }, { name: 'sessionKeyEventRate:purchase' }], rowCount: 1,
  rows: [{ dimensionValues: [{ value: '20261129' }], metricValues: [{ value: '100' }, { value: '0.02' }] }],
};
function configure(mapping: object = { ga4PropertyId: '123', metaAdAccountId: 'act_456' }) {
  resetEnv({ NODE_ENV: 'test', STORE_ANALYTICS_CONFIG: JSON.stringify({ [store.shopDomain]: mapping }), GA4_SERVICE_ACCOUNT_EMAIL: 'test@example.test', GA4_SERVICE_ACCOUNT_PRIVATE_KEY: key, META_ACCESS_TOKEN: 'test-only-meta' });
}
function response(url: string) {
  if (url.includes('oauth2.googleapis.com')) return { body: { access_token: 'test-google' } };
  if (url.includes('analyticsadmin')) return { body: { timeZone: 'UTC' } };
  if (url.includes('analyticsdata')) return { body: report };
  if (url.includes('/insights?')) return { body: { data: [{ date_start: '2026-11-29', spend: '42.50', account_currency: 'USD' }] } };
  return { body: { currency: 'USD', timezone_name: 'UTC' } };
}
beforeEach(() => configure());

describe('GA4 and Meta daily ingestion', () => {
  it('uses GA4 purchase session rate and Meta spend, independently of Shopify order count', async () => {
    const { calls } = mockFetch(response);
    const rows = points();
    await (await import('@/lib/server/storeAnalytics')).enrichMetrics(store, rows);
    expect(rows[1]).toMatchObject({ sessions: 100, conversionRate: 2, adSpend: 42.5 });
    expect(rows[0]).toMatchObject({ sessions: 0, adSpend: 0 });
    expect(rows[0].conversionRate).toBeUndefined();
    const request = calls.find((c) => c.url.includes('analyticsdata'))!;
    expect(JSON.parse(String(request.init.body)).metrics).toContainEqual({ name: 'sessionKeyEventRate:purchase' });
    const meta = calls.find((c) => c.url.includes('/insights?'))!;
    expect(meta.url).not.toContain('test-only-meta');
    expect(meta.init.headers).toMatchObject({ Authorization: 'Bearer test-only-meta' });
  });
  it('never reads another store property through an unmapped domain', async () => {
    const { calls } = mockFetch(() => { throw new Error('must not fetch'); });
    const rows = points();
    await (await import('@/lib/server/storeAnalytics')).enrichMetrics({ ...store, shopDomain: 'other.myshopify.com' }, rows);
    expect(calls).toHaveLength(0);
    expect(rows[1].sessions).toBeUndefined();
    expect(rows[1].adSpend).toBeUndefined();
  });
  it('does not turn authentication failures into zero sessions', async () => {
    mockFetch(() => ({ status: 403 }));
    const rows = points();
    await expect((await import('@/lib/server/storeAnalytics')).enrichMetrics(store, rows)).rejects.toThrow(/403/);
    expect(rows[0].sessions).toBeUndefined();
  });
  it('refuses to combine GA4 and Shopify days in different timezones', async () => {
    mockFetch((url) => url.includes('analyticsadmin') ? { body: { timeZone: 'Asia/Karachi' } } : response(url));
    await expect((await import('@/lib/server/storeAnalytics')).enrichMetrics(store, points())).rejects.toThrow(/GA4 timezone/);
  });
  it('refuses to mix Meta spend in a different currency', async () => {
    configure({ metaAdAccountId: 'act_456' });
    mockFetch(() => ({ body: { currency: 'EUR', timezone_name: 'UTC' } }));
    await expect((await import('@/lib/server/storeAnalytics')).enrichMetrics(store, points())).rejects.toThrow(/currency/);
  });
  it('refuses a Meta reporting timezone mismatch', async () => {
    configure({ metaAdAccountId: 'act_456' });
    mockFetch(() => ({ body: { currency: 'USD', timezone_name: 'America/New_York' } }));
    await expect((await import('@/lib/server/storeAnalytics')).enrichMetrics(store, points())).rejects.toThrow(/timezone/);
  });
  it('does not treat a malformed GA4 report as an empty store', async () => {
    mockFetch((url) => url.includes('analyticsdata') ? { body: {} } : response(url));
    await expect((await import('@/lib/server/storeAnalytics')).enrichMetrics(store, points())).rejects.toThrow(/report columns/);
  });
  it('rejects sampled and thresholded GA4 reports', async () => {
    mockFetch((url) => url.includes('analyticsdata') ? { body: { ...report, metadata: { subjectToThresholding: true } } } : response(url));
    await expect((await import('@/lib/server/storeAnalytics')).enrichMetrics(store, points())).rejects.toThrow(/thresholded/);
  });
  it('rejects truncated GA4 reports', async () => {
    mockFetch((url) => url.includes('analyticsdata') ? { body: { ...report, rowCount: 2 } } : response(url));
    await expect((await import('@/lib/server/storeAnalytics')).enrichMetrics(store, points())).rejects.toThrow(/incomplete/);
  });
  it('uses Meta pagination cursors without following arbitrary next URLs', async () => {
    configure({ metaAdAccountId: 'act_456' });
    const { calls } = mockFetch((url) => {
      if (!url.includes('/insights?')) return response(url);
      if (!url.includes('after=')) return { body: { data: [{ date_start: '2026-11-28', spend: '10', account_currency: 'USD' }], paging: { next: 'https://untrusted.example/steal', cursors: { after: 'page2' } } } };
      return { body: { data: [{ date_start: '2026-11-29', spend: '20', account_currency: 'USD' }] } };
    });
    const rows = points();
    await (await import('@/lib/server/storeAnalytics')).enrichMetrics(store, rows);
    expect(rows.map((p) => p.adSpend)).toEqual([10, 20]);
    expect(calls.every((c) => new URL(c.url).hostname === 'graph.facebook.com')).toBe(true);
  });
  it('rejects invalid account IDs before attaching any provider credentials', async () => {
    configure({ ga4PropertyId: '../456' });
    const { calls } = mockFetch(response);
    await expect((await import('@/lib/server/storeAnalytics')).enrichMetrics(store, points())).rejects.toThrow(/property ID/);
    expect(calls).toHaveLength(0);
  });
});
