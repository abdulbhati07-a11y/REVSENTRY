/**
 * Alert pipeline (lib/server/pipeline.ts) — the seam between detection and
 * delivery.
 *
 * Everything here runs against the local JSON store with no integrations
 * configured, which is also the security property worth asserting: with no
 * Slack/Resend/Twilio credentials the pipeline must persist alerts and send
 * nothing at all.
 *
 * The last describe block covers alert de-duplication, including the regression
 * test for the identifier mismatch this suite originally turned up.
 */

import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Alert, MetricPoint, Store, User } from '@/lib/server/types';
import { cleanupTempDirs, days, mockFetch, resetEnv } from './helpers/support';

afterAll(cleanupTempDirs);
afterEach(() => vi.useRealTimers());

/** A week of 1000/100 orders, then a day where everything falls together. */
const DROP_SERIES: MetricPoint[] = days(8, (i) => ({
  revenue: i < 7 ? 1000 : 700,
  orders: i < 7 ? 100 : 70,
  refunds: i < 7 ? 1 : 4,
  sessions: 1000,
  conversionRate: i < 7 ? 10 : 7,
}));

const USER: User = {
  id: 'u-1',
  email: 'owner@example.test',
  passwordHash: 'salt:hash',
  storeName: 'Alpha Store',
  createdAt: '2026-01-01T00:00:00.000Z',
  subscriptionStatus: 'active',
  plan: 'GROWTH',
};

const STORE: Store = {
  id: 's-1',
  userId: 'u-1',
  shopDomain: 'alpha.myshopify.com',
  installedAt: '2026-01-02T00:00:00.000Z',
  dropThresholdPct: 12,
};

let calls: { url: string; init: RequestInit }[];

beforeEach(() => {
  // No integrations configured: SHOPIFY_*, SLACK_*, RESEND_*, TWILIO_* and
  // ANTHROPIC_API_KEY are all unset, so ingest, delivery and AI are all no-ops.
  resetEnv({ NODE_ENV: 'test' });
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-01-09T12:00:00Z'));
  ({ calls } = mockFetch(() => ({ body: [] })));
});

/** Seed a user, their store and a metric series. */
async function seed(store: Partial<Store> = {}, series = DROP_SERIES) {
  const db = await import('@/lib/server/db');
  if (!(await db.findUserById(USER.id))) await db.insertUser(USER);
  // upsertStore merges on shop_domain, so a second store needs a new domain.
  const full = await db.upsertStore({ ...STORE, ...store });
  await db.upsertMetrics(full.id, series);
  return full;
}

/* ============================== offline run =============================== */

describe('pipeline — offline run', () => {
  it('ingests nothing and sends nothing when no integration is configured', async () => {
    const store = await seed();
    const { runPipeline } = await import('@/lib/server/pipeline');

    const result = await runPipeline(store);

    expect(result.ingestedDays).toBe(0);
    // The whole point: unconfigured channels must not be reached.
    expect(calls).toHaveLength(0);
  });

  it('creates one alert per tripped metric', async () => {
    const store = await seed();
    const { runPipeline } = await import('@/lib/server/pipeline');

    const result = await runPipeline(store);

    expect(result.signals).toBe(4);
    expect(result.alerts.map((a) => a.metric)).toEqual([
      'REVENUE',
      'ORDERS',
      'CONVERSION',
      'REFUND RATE',
    ]);
  });

  it('records no channel as sent when nothing is configured', async () => {
    const store = await seed();
    const { runPipeline } = await import('@/lib/server/pipeline');

    const { alerts } = await runPipeline(store);

    for (const alert of alerts) expect(alert.channelsSent).toEqual([]);
  });

  it('fills cause, confidence and action from the offline heuristic', async () => {
    const store = await seed();
    const { runPipeline } = await import('@/lib/server/pipeline');

    const [revenue] = (await runPipeline(store)).alerts;

    // The heuristic is deterministic and needs no API key, so the pipeline
    // always produces a usable alert even with no Anthropic credentials.
    expect(revenue.cause).toContain('REVENUE fell');
    expect(revenue.analysisSource).toBe('rules');
    expect(revenue.cause).toContain('not been verified');
    expect(revenue.confidence).toBeUndefined();
    expect(revenue.action).toContain('Shopify');
  });

  it('carries the detected numbers onto the alert', async () => {
    const store = await seed();
    const { runPipeline } = await import('@/lib/server/pipeline');

    const [revenue] = (await runPipeline(store)).alerts;

    expect(revenue).toMatchObject({
      storeId: 's-1',
      metric: 'REVENUE',
      currentValue: 700,
      baselineValue: 1000,
      deltaPct: -30,
      severity: 'critical',
    });
  });

  it('persists the alerts it created', async () => {
    const store = await seed();
    const db = await import('@/lib/server/db');
    const { runPipeline } = await import('@/lib/server/pipeline');

    const { alerts } = await runPipeline(store);
    const stored = await db.getAlerts(store.id);

    expect(stored.map((a: Alert) => a.id).sort()).toEqual(alerts.map((a) => a.id).sort());
  });

  it('honours the store sensitivity threshold', async () => {
    // Revenue/orders/conversion all move −30%. Refunds hold at 1, but because
    // orders fall the refund *rate* rises 1% → 1.43% (+43%), so it clears 12%
    // without clearing 50%.
    const gentle = days(8, (i) => ({
      revenue: i < 7 ? 1000 : 700,
      orders: i < 7 ? 100 : 70,
      refunds: 1,
      sessions: 1000,
  conversionRate: i < 7 ? 10 : 7,
    }));

    const { runPipeline } = await import('@/lib/server/pipeline');
    expect((await runPipeline(await seed({ dropThresholdPct: 50 }, gentle))).alerts).toEqual([]);

    const looser = await seed(
      { dropThresholdPct: 12, id: 's-2', shopDomain: 'beta.myshopify.com' },
      gentle,
    );
    expect((await runPipeline(looser)).alerts.map((a) => a.metric)).toEqual([
      'REVENUE',
      'ORDERS',
      'CONVERSION',
      'REFUND RATE',
    ]);
  });

  it('does nothing for a store with no metrics yet', async () => {
    const store = await seed({}, []);
    const { runPipeline } = await import('@/lib/server/pipeline');

    const result = await runPipeline(store);
    expect(result.alerts).toEqual([]);
    expect(result.signals).toBe(0);
  });

  it('skips detection for a store whose owner record is missing', async () => {
    const db = await import('@/lib/server/db');
    const store = await db.upsertStore(STORE);
    await db.upsertMetrics(store.id, DROP_SERIES);
    const { runPipeline } = await import('@/lib/server/pipeline');

    // This store's user row was never written. `hasPaidAccess` answers false for
    // a missing user — entitlement cannot be established — so the store is not
    // swept, and, which is what this test has always covered, it must not crash
    // the sweep either. It reports the skip rather than nothing at all.
    const result = await runPipeline(store);
    expect(result).toEqual({
      ingestedDays: 0,
      signals: 0,
      alerts: [],
      skipped: 'not-entitled',
    });
  });
});

/* ============================ entitlement gate ============================ */

describe('pipeline — monitoring is the paid product', () => {
  /** A user in the given subscription state, with the drop series already seeded. */
  async function seedAs(
    subscriptionStatus: User['subscriptionStatus'],
    plan: User['plan'],
  ) {
    const db = await import('@/lib/server/db');
    await db.insertUser({ ...USER, subscriptionStatus, plan });
    const store = await db.upsertStore(STORE);
    await db.upsertMetrics(store.id, DROP_SERIES);
    return store;
  }

  it('detects and alerts for an entitled account', async () => {
    const store = await seedAs('active', 'GROWTH');
    const { runPipeline } = await import('@/lib/server/pipeline');

    const result = await runPipeline(store);
    expect(result.signals).toBe(4);
    expect(result.alerts).toHaveLength(4);
    expect(result.skipped).toBeUndefined();
  });

  it.each<[string, User['subscriptionStatus'], User['plan']]>([
    ['an account that never subscribed', 'none', undefined],
    ['a cancelled subscription', 'canceled', 'GROWTH'],
    ['a subscription in dunning', 'past_due', 'GROWTH'],
  ])('writes no alert and reports the skip for %s', async (_label, status, plan) => {
    const store = await seedAs(status, plan);
    const db = await import('@/lib/server/db');
    const { runPipeline } = await import('@/lib/server/pipeline');

    const result = await runPipeline(store);

    expect(result).toEqual({
      ingestedDays: 0,
      signals: 0,
      alerts: [],
      skipped: 'not-entitled',
    });
    // Nothing was persisted either — an alert written for a store nobody will be
    // told about would only make /alerts claim history the account is not owed.
    expect(await db.getAlerts(store.id, 100)).toEqual([]);
  });
});

/* ============================ dedupe behaviour ============================ */

describe('pipeline — alert de-duplication', () => {
  it('suppresses a metric whose alert is already recent, and leaves the others alone', async () => {
    const db = await import('@/lib/server/db');
    const store = await seed();
    const { runPipeline } = await import('@/lib/server/pipeline');

    // The label is the shared identifier: pipeline.ts probes with signal.label
    // and persists alert.metric = signal.label. These assertions fail if the two
    // ever drift apart again.
    await db.insertAlert({
      id: 'pre-existing',
      storeId: store.id,
      createdAt: new Date().toISOString(),
      metric: 'REVENUE',
      currentValue: 700,
      baselineValue: 1000,
      deltaPct: -30,
      severity: 'critical',
      channelsSent: [],
    });

    const { alerts } = await runPipeline(store);
    // Revenue is suppressed; every other metric still creates its own alert.
    expect(alerts.map((a) => a.metric)).toEqual(['ORDERS', 'CONVERSION', 'REFUND RATE']);
  });

  it('honours alerts written before this change, so no migration is needed', async () => {
    const db = await import('@/lib/server/db');
    const store = await seed();
    const { runPipeline } = await import('@/lib/server/pipeline');

    // Rows already in the table were written with metric = the display label
    // ('REVENUE'), which is exactly what the probe now asks for. They keep
    // working as-is — nothing has to be rewritten or back-filled.
    await db.insertAlert({
      id: 'legacy-row',
      storeId: store.id,
      createdAt: new Date(Date.now() - 60_000).toISOString(),
      metric: 'REVENUE',
      currentValue: 690,
      baselineValue: 1000,
      deltaPct: -31,
      severity: 'critical',
      channelsSent: ['slack'],
    });

    expect((await runPipeline(store)).alerts.map((a) => a.metric)).not.toContain('REVENUE');
  });

  it('ignores an alert older than the six-hour window', async () => {
    const db = await import('@/lib/server/db');
    const store = await seed();
    const { runPipeline } = await import('@/lib/server/pipeline');

    await db.insertAlert({
      id: 'stale',
      storeId: store.id,
      createdAt: new Date(Date.now() - 7 * 3600_000).toISOString(),
      metric: 'REVENUE',
      currentValue: 700,
      baselineValue: 1000,
      deltaPct: -30,
      severity: 'critical',
      channelsSent: [],
    });

    // Outside the window the metric is free to fire again.
    expect((await runPipeline(store)).alerts.map((a) => a.metric)).toContain('REVENUE');
  });

  /**
   * Regression test for the de-duplication defect.
   *
   * pipeline.ts used to probe with `signal.metric` (the internal key, 'revenue')
   * while persisting `alert.metric = signal.label` ('REVENUE').
   * `recentAlertExists` compares metric strings exactly, so the probe could never
   * match a row this pipeline had written: three consecutive sweeps produced
   * 4 / 4 / 4 alerts and 12 rows, with nothing suppressed, instead of the
   * documented one alert per metric per 6h.
   */
  it('creates no new alerts when the same drop is detected repeatedly within six hours', async () => {
    const store = await seed();
    const { runPipeline } = await import('@/lib/server/pipeline');

    const first = await runPipeline(store);
    expect(first.alerts).toHaveLength(4);

    const second = await runPipeline(store);
    expect(second.alerts).toHaveLength(0);

    const third = await runPipeline(store);
    expect(third.alerts).toHaveLength(0);

    // Only the first sweep's rows exist — nothing was written on re-detection.
    const db = await import('@/lib/server/db');
    expect(await db.getAlerts(store.id, 100)).toHaveLength(4);
  });

  it('stores alerts under the display label, which is the shared identifier', async () => {
    const store = await seed();
    const { runPipeline } = await import('@/lib/server/pipeline');

    // app/alerts/page.tsx renders `a.metric` directly, so the label is what users
    // see — and it is the same value the dedupe probe looks for. The Alert
    // schema and the stored representation are unchanged by the fix.
    const { alerts } = await runPipeline(store);
    expect(alerts.map((a) => a.metric)).toEqual(['REVENUE', 'ORDERS', 'CONVERSION', 'REFUND RATE']);
    expect(alerts.map((a) => a.metric)).not.toContain('revenue');
  });
});

/* ==================== a failed ingest is reported, not hidden ============== */

describe('pipeline — ingestion failures are surfaced', () => {
  /** Shopify configured, so ingestion is attempted rather than skipped. */
  function bootShopify(): void {
    resetEnv({
      NODE_ENV: 'test',
      SHOPIFY_API_KEY: 'test-only-shopify-api-key',
      SHOPIFY_API_SECRET: 'test-only-shopify-api-secret',
    });
  }

  it('names the failure and pauses detection on stale history', async () => {
    // Shopify configured with the Admin API refusing the token — the production
    // shape of a non-expiring offline token, which is what this suite's sibling
    // (shopify-token.test.ts) exists to prevent.
    bootShopify();
    mockFetch(() => ({
      status: 403,
      body: { errors: 'Non-expiring access tokens are no longer accepted' },
    }));
    const store = await seed({ accessToken: 'shpat_permanent' });
    const { runPipeline } = await import('@/lib/server/pipeline');

    const result = await runPipeline(store);

    // `ingestedDays: 0` on its own is byte-identical to a store with no orders,
    // and reporting only that is how a total ingestion outage stayed invisible
    // for the life of the store. The reason travels with it now.
    expect(result.ingestedDays).toBe(0);
    expect(result.ingestError).toMatch(/Shopify Admin API .* → 403/);
    // A failed reconciliation must not generate fresh alerts on stale history.
    expect(result.signals).toBe(0);
    expect(result.skipped).toBe('sync-failed');
  });

  it('reports nothing when ingestion succeeds', async () => {
    bootShopify();
    mockFetch((url) => ({ body: url.includes('shop.json') ? { shop: { currency: 'USD', iana_timezone: 'UTC' } } : { orders: [] } }));
    const store = await seed({ accessToken: 'shpat_live' });
    const { runPipeline } = await import('@/lib/server/pipeline');

    expect((await runPipeline(store)).ingestError).toBeUndefined();
  });
});
