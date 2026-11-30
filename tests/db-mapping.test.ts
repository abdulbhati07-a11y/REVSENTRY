/**
 * Priority 6 — repository row mapping.
 *
 * The mappers (toUser/userRow, toStore/storeRow, toPoint, toAlert) are
 * module-private, so they are exercised the way production exercises them:
 * through the public repository against a Supabase (PostgREST) backend. That
 * also covers the requirement in both directions — snake_case rows coming back
 * as camelCase objects, and camelCase objects going out as snake_case rows.
 *
 * `fetch` is replaced by a small in-memory PostgREST stand-in, so the whole
 * file runs offline against a throwaway database. No Supabase project is
 * involved and no credentials are real.
 */

import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { Alert, Store, User } from '@/lib/server/types';
import { cleanupTempDirs, mockFetch, resetEnv } from './helpers/support';

afterAll(cleanupTempDirs);

const SUPABASE_URL = 'https://test-project.supabase.co';
const SERVICE_ROLE_KEY = 'test-only-service-role-key';

type Row = Record<string, unknown>;

/**
 * A tiny PostgREST emulator: enough of GET/POST/PATCH plus `eq`/`gte` filters,
 * `order`, `limit` and `on_conflict` to serve the repository's four verbs. Rows
 * are stored exactly as received, so what the repository sends is what a test
 * can inspect.
 */
function fakePostgrest() {
  const tables = new Map<string, Row[]>();

  const { calls } = mockFetch((rawUrl, init) => {
    const url = new URL(rawUrl);
    const table = url.pathname.split('/').pop()!;
    const rows = tables.get(table) ?? [];
    const method = (init.method ?? 'GET').toUpperCase();
    const params = url.searchParams;

    const filters = [...params.entries()].filter(
      ([k]) => !['select', 'order', 'limit', 'on_conflict'].includes(k),
    );
    const matches = (row: Row) =>
      filters.every(([key, expr]) => {
        const [op, ...rest] = expr.split('.');
        const value = rest.join('.');
        return op === 'gte' ? String(row[key]) >= value : String(row[key]) === value;
      });

    const respond = (selected: Row[], status = 200) => {
      let out = selected;
      const order = params.get('order');
      if (order) {
        const [field, dir] = order.split('.');
        out = [...out].sort((a, b) =>
          dir === 'desc'
            ? String(b[field]).localeCompare(String(a[field]))
            : String(a[field]).localeCompare(String(b[field])),
        );
      }
      const limit = params.get('limit');
      if (limit) out = out.slice(0, Number(limit));
      return { status, body: out };
    };

    if (method === 'GET') return respond(rows.filter(matches));

    if (method === 'POST') {
      const body = JSON.parse(String(init.body));
      const incoming: Row[] = Array.isArray(body) ? body : [body];
      const onConflict = params.get('on_conflict');
      const stored = incoming.map((row) => {
        if (onConflict) {
          const keys = onConflict.split(',');
          const existing = rows.find((r) => keys.every((k) => r[k] === row[k]));
          if (existing) {
            Object.assign(existing, row);
            return existing;
          }
        }
        rows.push(row);
        return row;
      });
      tables.set(table, rows);
      return respond(stored, 201);
    }

    if (method === 'PATCH') {
      const patch = JSON.parse(String(init.body));
      const updated = rows.filter(matches);
      for (const row of updated) Object.assign(row, patch);
      tables.set(table, rows);
      return respond(updated);
    }

    return { status: 405, body: [] };
  });

  return { tables, calls };
}

/** Fresh module graph pointed at the fake PostgREST backend. */
async function loadDb() {
  resetEnv({
    NODE_ENV: 'test',
    SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY: SERVICE_ROLE_KEY,
  });
  return import('@/lib/server/db');
}

let db: Awaited<ReturnType<typeof loadDb>>;
let calls: { url: string; init: RequestInit }[];
let tables: Map<string, Row[]>;

/** Preload a table with rows as if they already existed in Postgres. */
function seed(table: string, rows: Row[]): void {
  tables.set(table, rows);
}

beforeEach(async () => {
  ({ calls, tables } = fakePostgrest());
  db = await loadDb();
});

/** The JSON body of the first request matching `method` and `table`. */
function sentBody(method: string, table: string): Row {
  const call = calls.find(
    (c) => (c.init.method ?? 'GET').toUpperCase() === method && c.url.includes(`/rest/v1/${table}`),
  );
  if (!call) throw new Error(`no ${method} ${table} request was made`);
  const body = JSON.parse(String(call.init.body));
  return Array.isArray(body) ? body[0] : body;
}

const FULL_USER: User = {
  id: 'u-1',
  email: 'owner@example.test',
  passwordHash: 'aabb:ccdd',
  storeName: 'Alpha Store',
  createdAt: '2026-01-01T00:00:00.000Z',
  stripeCustomerId: 'cus_test_1',
  plan: 'GROWTH',
  subscriptionStatus: 'active',
  alertEmail: 'alerts@example.test',
  alertPhone: '+15550000000',
};

const REGISTRATION_ROW: Row = {
  id: 'u-1',
  email: 'owner@example.test',
  password_hash: 'aabb:ccdd',
  store_name: 'Alpha Store',
  created_at: '2026-01-01T00:00:00.000Z',
  stripe_customer_id: 'cus_test_1',
  plan: 'GROWTH',
  subscription_status: 'active',
  alert_email: 'alerts@example.test',
  alert_phone: '+15550000000',
};

const FULL_STORE: Store = {
  id: 's-1',
  userId: 'u-1',
  shopDomain: 'alpha.myshopify.com',
  accessToken: 'shpat_test_token',
  refreshToken: 'shprt_test_refresh_token',
  tokenExpiresAt: '2026-01-02T01:00:00.000Z',
  installedAt: '2026-01-02T00:00:00.000Z',
  dropThresholdPct: 18,
};

const STORE_ROW: Row = {
  id: 's-1',
  user_id: 'u-1',
  shop_domain: 'alpha.myshopify.com',
  access_token: 'shpat_test_token',
  refresh_token: 'shprt_test_refresh_token',
  token_expires_at: '2026-01-02T01:00:00.000Z',
  installed_at: '2026-01-02T00:00:00.000Z',
  drop_threshold_pct: 18,
};

const FULL_ALERT: Alert = {
  id: 'a-1',
  storeId: 's-1',
  createdAt: '2026-02-01T12:00:00.000Z',
  metric: 'REVENUE',
  currentValue: 800,
  baselineValue: 1000,
  deltaPct: -20,
  severity: 'warn',
  cause: 'Traffic fell',
  confidence: 0.72,
  action: 'Check ad spend',
  channelsSent: ['slack'],
};

/* ================================== users ================================= */

describe('repository mapping — users', () => {
  it('reads a snake_case row into a camelCase User', async () => {
    seed('users', [REGISTRATION_ROW]);
    expect(await db.findUserById('u-1')).toEqual(FULL_USER);
  });

  it('turns null and empty columns into undefined rather than the string "null"', async () => {
    seed('users', [
      {
        id: 'u-2',
        email: 'b@example.test',
        password_hash: 'x:y',
        store_name: 'B',
        created_at: '2026-01-01T00:00:00.000Z',
        stripe_customer_id: null,
        plan: null,
        subscription_status: null,
        alert_email: '',
        alert_phone: null,
      },
    ]);

    const user = (await db.findUserById('u-2'))!;
    expect(user.stripeCustomerId).toBeUndefined();
    expect(user.plan).toBeUndefined();
    expect(user.alertEmail).toBeUndefined();
    expect(user.alertPhone).toBeUndefined();
    // A missing subscription status must not become the string 'null'.
    expect(user.subscriptionStatus).toBe('none');
  });

  it('normalizes created_at to an ISO string', async () => {
    seed('users', [
      {
        id: 'u-3',
        email: 'c@example.test',
        password_hash: 'x:y',
        store_name: 'C',
        created_at: '2026-03-04T05:06:07.000Z',
      },
    ]);

    expect((await db.findUserById('u-3'))!.createdAt).toBe('2026-03-04T05:06:07.000Z');
  });

  it('writes a camelCase User as a snake_case row and reads it back unchanged', async () => {
    const stored = await db.insertUser(FULL_USER);

    expect(stored).toEqual(FULL_USER);
    expect(Object.keys(tables.get('users')![0]).sort()).toEqual(Object.keys(REGISTRATION_ROW).sort());
    expect(sentBody('POST', 'users').store_name).toBe('Alpha Store');
  });

  it('writes empty optional strings as SQL null', async () => {
    await db.insertUser({ ...FULL_USER, alertEmail: '', alertPhone: '', stripeCustomerId: '' });

    const row = tables.get('users')![0];
    expect(row.alert_email).toBeNull();
    expect(row.alert_phone).toBeNull();
    expect(row.stripe_customer_id).toBeNull();
  });

  it('patches only the supplied columns, in snake_case', async () => {
    seed('users', [
      {
        id: 'u-1',
        email: 'a@example.test',
        password_hash: 'x:y',
        store_name: 'A',
        created_at: '2026-01-01T00:00:00.000Z',
      },
    ]);

    await db.updateUser('u-1', { alertEmail: 'new@example.test' });

    expect(sentBody('PATCH', 'users')).toEqual({ alert_email: 'new@example.test' });
  });

  it('looks users up by lowercased email', async () => {
    await db.findUserByEmail('Owner@Example.TEST');

    expect(calls[0].url).toContain('email=eq.owner%40example.test');
  });

  it('looks users up by stripe customer id', async () => {
    await db.findUserByStripeCustomer('cus_test_1');

    expect(calls[0].url).toContain('stripe_customer_id=eq.cus_test_1');
  });
});

/* ================================= stores ================================= */

describe('repository mapping — stores', () => {
  it('reads a snake_case row into a camelCase Store', async () => {
    seed('stores', [STORE_ROW]);
    expect(await db.findStoreById('s-1')).toEqual(FULL_STORE);
  });

  it('defaults drop_threshold_pct to 12 when the column is absent or unusable', async () => {
    seed('stores', [
      { id: 's-2', user_id: 'u-1', shop_domain: 'a.myshopify.com' },
      { id: 's-3', user_id: 'u-1', shop_domain: 'b.myshopify.com', drop_threshold_pct: 'not-a-number' },
    ]);

    expect((await db.findStoreById('s-2'))!.dropThresholdPct).toBe(12);
    expect((await db.findStoreById('s-3'))!.dropThresholdPct).toBe(12);
  });

  it('maps an impossible SQL NULL threshold to 0 — recorded, not endorsed', async () => {
    // schema.sql declares `drop_threshold_pct integer not null default 12`, so
    // this row cannot exist in a real deployment. It is asserted anyway because
    // the documented 12 fallback does *not* cover it: `Number(null)` is 0, which
    // passes the isFinite check. A 0 threshold would trip on any harmful move at
    // all, including a perfectly flat metric (harmfulMove === 0 >= 0).
    seed('stores', [
      { id: 's-4', user_id: 'u-1', shop_domain: 'c.myshopify.com', drop_threshold_pct: null },
    ]);

    expect((await db.findStoreById('s-4'))!.dropThresholdPct).toBe(0);
  });

  it('turns null access_token and installed_at into undefined', async () => {
    seed('stores', [
      { id: 's-5', user_id: 'u-1', shop_domain: 'd.myshopify.com', access_token: null, installed_at: null },
    ]);

    const store = (await db.findStoreById('s-5'))!;
    expect(store.accessToken).toBeUndefined();
    expect(store.installedAt).toBeUndefined();
  });

  it('round-trips a Store through upsert and back', async () => {
    expect(await db.upsertStore(FULL_STORE)).toEqual(FULL_STORE);
  });

  it('merges reinstalls on shop_domain rather than duplicating the store', async () => {
    await db.upsertStore(FULL_STORE);
    await db.upsertStore({
      ...FULL_STORE,
      id: 's-2',
      accessToken: 'shpat_reinstalled',
      dropThresholdPct: 25,
    });

    const upserts = calls.filter((c) => c.url.includes('on_conflict=shop_domain'));
    expect(upserts).toHaveLength(2);
    // The second install merged into the existing domain row...
    expect(tables.get('stores')).toHaveLength(1);
    expect(tables.get('stores')![0].access_token).toBe('shpat_reinstalled');
    expect(tables.get('stores')![0].drop_threshold_pct).toBe(25);
  });

  it('scopes a store lookup to one user and orders by id', async () => {
    await db.findStoresByUser('u-1');

    expect(calls[0].url).toContain('user_id=eq.u-1');
    expect(calls[0].url).toContain('order=id.asc');
  });

  it('excludes the id column from a store patch so the primary key cannot move', async () => {
    seed('stores', [{ id: 's-1', user_id: 'u-1', shop_domain: 'a.myshopify.com', drop_threshold_pct: 12 }]);

    await db.updateStore('s-1', { dropThresholdPct: 30 });

    expect(sentBody('PATCH', 'stores')).toEqual({ drop_threshold_pct: 30 });
  });

  it('revokes a store by nulling its whole token set and leaves the row in place', async () => {
    // A copy — the fake PostgREST applies PATCH in place, and STORE_ROW is
    // shared with the read-only tests above.
    seed('stores', [{ ...STORE_ROW }]);

    const store = await db.disconnectStore('s-1');

    // The refresh token goes too: Shopify revokes it on uninstall, so keeping it
    // would leave a dead credential on the row and a stale expiry that still
    // reads as a live connection.
    expect(sentBody('PATCH', 'stores')).toEqual({
      access_token: null,
      refresh_token: null,
      token_expires_at: null,
    });
    // The row survives so the metric history is kept for a reinstall.
    expect(tables.get('stores')).toHaveLength(1);
    expect(store!.accessToken).toBeUndefined();
    expect(store!.refreshToken).toBeUndefined();
    expect(store!.tokenExpiresAt).toBeUndefined();
  });

  it('reports no store when disconnecting an id that does not exist', async () => {
    expect(await db.disconnectStore('nope')).toBeUndefined();
  });
});

/* ================================= metrics ================================ */

const POINT_ROW: Row = {
  store_id: 's-1',
  date: '2026-02-01',
  revenue: 1234.5,
  orders: 12,
  refunds: 1,
  refund_amount: 40,
  sessions: 500,
  ad_spend: 75,
};

describe('repository mapping — metric points', () => {
  it('reads snake_case metric rows into camelCase points', async () => {
    seed('metric_points', [POINT_ROW]);

    expect(await db.getMetrics('s-1')).toEqual([
      {
        date: '2026-02-01',
        revenue: 1234.5,
        orders: 12,
        refunds: 1,
        refundAmount: 40,
        sessions: 500,
        adSpend: 75,
      },
    ]);
  });

  it('leaves optional metric columns undefined when null', async () => {
    seed('metric_points', [{ ...POINT_ROW, sessions: null, ad_spend: null }]);

    const point = (await db.getMetrics('s-1'))[0];
    expect(point.sessions).toBeUndefined();
    expect(point.adSpend).toBeUndefined();
  });

  it('coerces numeric strings coming back from Postgres', async () => {
    seed('metric_points', [{ ...POINT_ROW, revenue: '10.25', orders: '3' }]);

    const point = (await db.getMetrics('s-1'))[0];
    expect(point.revenue).toBe(10.25);
    expect(point.orders).toBe(3);
  });

  it('truncates a timestamp date column to YYYY-MM-DD', async () => {
    seed('metric_points', [{ ...POINT_ROW, date: '2026-02-01T00:00:00.000Z' }]);

    expect((await db.getMetrics('s-1'))[0].date).toBe('2026-02-01');
  });

  it('writes points as snake_case and merges on (store_id, date)', async () => {
    const point = {
      date: '2026-02-01',
      revenue: 100,
      orders: 2,
      refunds: 0,
      refundAmount: 0,
      sessions: 50,
      adSpend: 5,
    };
    await db.upsertMetrics('s-1', [point]);

    expect(calls[0].url).toContain('on_conflict=store_id%2Cdate');
    expect(tables.get('metric_points')![0]).toEqual({
      store_id: 's-1',
      date: '2026-02-01',
      revenue: 100,
      orders: 2,
      refunds: 0,
      refund_amount: 0,
      sessions: 50,
      ad_spend: 5,
      conversion_rate: null,
    });
  });

  it('writes absent optional metric fields as null, not undefined', async () => {
    await db.upsertMetrics('s-1', [
      { date: '2026-02-01', revenue: 100, orders: 2, refunds: 0, refundAmount: 0 },
    ]);

    const row = tables.get('metric_points')![0];
    expect(row.sessions).toBeNull();
    expect(row.ad_spend).toBeNull();
  });

  it('skips the request entirely for an empty point list', async () => {
    await db.upsertMetrics('s-1', []);

    expect(calls).toHaveLength(0);
  });

  it('round-trips a point through upsert and back', async () => {
    const point = {
      date: '2026-02-01',
      revenue: 100,
      orders: 2,
      refunds: 0,
      refundAmount: 0,
      sessions: 50,
      adSpend: 5,
    };
    await db.upsertMetrics('s-1', [point]);

    expect(await db.getMetrics('s-1')).toEqual([point]);
  });
});

/* ================================== alerts ================================ */

const ALERT_ROW: Row = {
  id: 'a-1',
  store_id: 's-1',
  created_at: '2026-02-01T12:00:00.000Z',
  metric: 'REVENUE',
  current_value: 800,
  baseline_value: 1000,
  delta_pct: -20,
  severity: 'warn',
  cause: 'Traffic fell',
  confidence: 0.72,
  action: 'Check ad spend',
  channels_sent: ['slack'],
};

describe('repository mapping — alerts', () => {
  it('reads a snake_case row into a camelCase Alert', async () => {
    seed('alerts', [ALERT_ROW]);

    expect(await db.getAlerts('s-1')).toEqual([FULL_ALERT]);
  });

  it('defaults a missing severity to info and a non-array channels_sent to []', async () => {
    seed('alerts', [
      {
        ...ALERT_ROW,
        id: 'a-2',
        severity: null,
        cause: null,
        confidence: null,
        action: null,
        channels_sent: null,
      },
    ]);

    const alert = (await db.getAlerts('s-1'))[0];
    expect(alert.severity).toBe('info');
    expect(alert.channelsSent).toEqual([]);
    expect(alert.cause).toBeUndefined();
    expect(alert.confidence).toBeUndefined();
    expect(alert.action).toBeUndefined();
  });

  it('never exposes a non-array channels_sent as a broken value', async () => {
    seed('alerts', [{ ...ALERT_ROW, channels_sent: 'slack' }]);

    expect((await db.getAlerts('s-1'))[0].channelsSent).toEqual([]);
  });

  it('round-trips an Alert through insert and back', async () => {
    expect(await db.insertAlert(FULL_ALERT)).toEqual(FULL_ALERT);
  });

  it('writes absent cause/confidence/action as null', async () => {
    await db.insertAlert({
      ...FULL_ALERT,
      cause: undefined,
      confidence: undefined,
      action: undefined,
    });

    const row = tables.get('alerts')![0];
    expect(row.cause).toBeNull();
    expect(row.confidence).toBeNull();
    expect(row.action).toBeNull();
  });

  it('orders alert history newest first and honours the limit', async () => {
    await db.getAlerts('s-1', 50);

    expect(calls[0].url).toContain('order=created_at.desc');
    expect(calls[0].url).toContain('limit=50');
  });

  it('matches the dedupe probe on store, metric and a recent timestamp', async () => {
    seed('alerts', [
      { ...ALERT_ROW, created_at: new Date().toISOString() },
    ]);

    expect(await db.recentAlertExists('s-1', 'REVENUE', 6 * 3600_000)).toBe(true);
    expect(await db.recentAlertExists('s-1', 'ORDERS', 6 * 3600_000)).toBe(false);

    const url = calls[0].url;
    expect(url).toContain('store_id=eq.s-1');
    expect(url).toContain('metric=eq.REVENUE');
    expect(url).toContain('created_at=gte.');
  });
});
