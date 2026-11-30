/**
 * Persistence — one narrow repository API, two interchangeable backends.
 *
 *   • Supabase (PostgREST over `fetch`) when SUPABASE_URL and
 *     SUPABASE_SERVICE_ROLE_KEY are both set. This is the production path:
 *     durable, multi-instance safe, and serverless friendly.
 *   • A local JSON file otherwise, so the app still runs with no credentials
 *     (dev, CI, first clone). Single-instance only — it will not persist on a
 *     read-only or multi-instance host.
 *
 * Every function is `async` regardless of backend, so callers do not change
 * when the backend does. Column names are snake_case in Postgres and camelCase
 * in TypeScript; the row mappers below are the only place that seam exists.
 */

import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { configured } from './env';
import { pgDelete, pgInsert, pgRpc, pgSelect, pgSelectOne, pgUpdate, pgUpsert } from './supabase';
import type { Alert, MetricPoint, Store, User } from './types';

/* ============================ file backend ============================ */

interface Schema {
  users: User[];
  stores: Store[];
  /** metrics keyed by storeId → date-sorted points */
  metrics: Record<string, MetricPoint[]>;
  alerts: Alert[];
  /** fixed-window rate-limit counters, keyed by bucket + window start */
  rateLimits: { bucket: string; windowStart: string; count: number }[];
}

const DATA_DIR = process.env.REVSENTRY_DATA_DIR ?? join(process.cwd(), '.data');
const DATA_FILE = join(DATA_DIR, 'revsentry.json');

const empty: Schema = { users: [], stores: [], metrics: {}, alerts: [], rateLimits: [] };

let cache: Schema | null = null;

function load(): Schema {
  if (cache) return cache;
  let next: Schema;
  try {
    if (existsSync(DATA_FILE)) {
      next = { ...empty, ...JSON.parse(readFileSync(DATA_FILE, 'utf8')) };
    } else {
      next = { ...empty };
    }
  } catch {
    next = { ...empty };
  }
  cache = next;
  return next;
}

function persist() {
  if (!cache) return;
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
  writeFileSync(DATA_FILE, JSON.stringify(cache, null, 2), 'utf8');
}

/** True when the Supabase backend is active. */
const remote = () => configured.supabase;

export function newId(): string {
  return randomUUID();
}

/* ============================= row mappers ============================= */

type Row = Record<string, unknown>;

const str = (v: unknown): string | undefined =>
  v === null || v === undefined || v === '' ? undefined : String(v);
const num = (v: unknown, fallback = 0): number => {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : fallback;
};
const optNum = (v: unknown): number | undefined => {
  if (v === null || v === undefined) return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
};

function toUser(r: Row): User {
  return {
    id: String(r.id),
    email: String(r.email),
    passwordHash: String(r.password_hash),
    storeName: String(r.store_name),
    createdAt: new Date(String(r.created_at)).toISOString(),
    stripeCustomerId: str(r.stripe_customer_id),
    paddleCustomerId: str(r.paddle_customer_id),
    plan: str(r.plan) as User['plan'],
    subscriptionStatus: (str(r.subscription_status) ?? 'none') as User['subscriptionStatus'],
    alertEmail: str(r.alert_email),
    alertPhone: str(r.alert_phone),
  };
}

function userRow(u: Partial<User>): Row {
  const r: Row = {};
  if (u.id !== undefined) r.id = u.id;
  if (u.email !== undefined) r.email = u.email;
  if (u.passwordHash !== undefined) r.password_hash = u.passwordHash;
  if (u.storeName !== undefined) r.store_name = u.storeName;
  if (u.createdAt !== undefined) r.created_at = u.createdAt;
  if (u.stripeCustomerId !== undefined) r.stripe_customer_id = u.stripeCustomerId || null;
  if (u.paddleCustomerId !== undefined) r.paddle_customer_id = u.paddleCustomerId || null;
  if (u.plan !== undefined) r.plan = u.plan ?? null;
  if (u.subscriptionStatus !== undefined) r.subscription_status = u.subscriptionStatus;
  if (u.alertEmail !== undefined) r.alert_email = u.alertEmail || null;
  if (u.alertPhone !== undefined) r.alert_phone = u.alertPhone || null;
  return r;
}

function toStore(r: Row): Store {
  return {
    id: String(r.id),
    userId: String(r.user_id),
    shopDomain: String(r.shop_domain),
    accessToken: str(r.access_token),
    refreshToken: str(r.refresh_token),
    tokenExpiresAt: r.token_expires_at
      ? new Date(String(r.token_expires_at)).toISOString()
      : undefined,
    installedAt: r.installed_at ? new Date(String(r.installed_at)).toISOString() : undefined,
    dropThresholdPct: num(r.drop_threshold_pct, 12),
    currency: str(r.currency),
    timeZone: str(r.time_zone),
    lastSyncedAt: str(r.last_synced_at),
    syncError: str(r.sync_error),
  };
}

function storeRow(s: Partial<Store>): Row {
  const r: Row = {};
  if (s.id !== undefined) r.id = s.id;
  if (s.userId !== undefined) r.user_id = s.userId;
  if (s.shopDomain !== undefined) r.shop_domain = s.shopDomain;
  if (s.accessToken !== undefined) r.access_token = s.accessToken || null;
  if (s.refreshToken !== undefined) r.refresh_token = s.refreshToken || null;
  if (s.tokenExpiresAt !== undefined) r.token_expires_at = s.tokenExpiresAt || null;
  if (s.installedAt !== undefined) r.installed_at = s.installedAt || null;
  if (s.dropThresholdPct !== undefined) r.drop_threshold_pct = s.dropThresholdPct;
  if (s.currency !== undefined) r.currency = s.currency;
  if (s.timeZone !== undefined) r.time_zone = s.timeZone;
  if (s.lastSyncedAt !== undefined) r.last_synced_at = s.lastSyncedAt || null;
  if (s.syncError !== undefined) r.sync_error = s.syncError || null;
  return r;
}

function toPoint(r: Row): MetricPoint {
  return {
    date: String(r.date).slice(0, 10),
    revenue: num(r.revenue),
    orders: num(r.orders),
    refunds: num(r.refunds),
    refundAmount: num(r.refund_amount),
    sessions: optNum(r.sessions),
    conversionRate: optNum(r.conversion_rate),
    adSpend: optNum(r.ad_spend),
  };
}

function toAlert(r: Row): Alert {
  return {
    id: String(r.id),
    storeId: String(r.store_id),
    createdAt: new Date(String(r.created_at)).toISOString(),
    metric: String(r.metric),
    currentValue: num(r.current_value),
    baselineValue: num(r.baseline_value),
    deltaPct: num(r.delta_pct),
    severity: (str(r.severity) ?? 'info') as Alert['severity'],
    cause: str(r.cause),
    confidence: optNum(r.confidence),
    analysisSource: str(r.analysis_source) as Alert['analysisSource'],
    action: str(r.action),
    channelsSent: Array.isArray(r.channels_sent) ? (r.channels_sent as string[]) : [],
  };
}

/* =============================== users =============================== */

export async function findUserByEmail(email: string): Promise<User | undefined> {
  const needle = email.toLowerCase();
  if (remote()) {
    // Emails are normalized to lowercase on signup and login, so `eq` is exact.
    const row = await pgSelectOne<Row>('users', { email: `eq.${needle}` });
    return row ? toUser(row) : undefined;
  }
  return load().users.find((u) => u.email.toLowerCase() === needle);
}

export async function findUserById(id: string): Promise<User | undefined> {
  if (remote()) {
    const row = await pgSelectOne<Row>('users', { id: `eq.${id}` });
    return row ? toUser(row) : undefined;
  }
  return load().users.find((u) => u.id === id);
}

export async function findUserByStripeCustomer(customerId: string): Promise<User | undefined> {
  if (remote()) {
    const row = await pgSelectOne<Row>('users', { stripe_customer_id: `eq.${customerId}` });
    return row ? toUser(row) : undefined;
  }
  return load().users.find((u) => u.stripeCustomerId === customerId);
}

/**
 * The Paddle-side twin of the lookup above, used by the webhook handler when an
 * event carries no custom data to identify the account directly.
 */
export async function findUserByPaddleCustomer(customerId: string): Promise<User | undefined> {
  if (remote()) {
    const row = await pgSelectOne<Row>('users', { paddle_customer_id: `eq.${customerId}` });
    return row ? toUser(row) : undefined;
  }
  return load().users.find((u) => u.paddleCustomerId === customerId);
}

export async function insertUser(user: User): Promise<User> {
  if (remote()) {
    const row = await pgInsert<Row>('users', userRow(user));
    return toUser(row);
  }
  load().users.push(user);
  persist();
  return user;
}

export async function updateUser(id: string, patch: Partial<User>): Promise<User | undefined> {
  if (remote()) {
    const row = await pgUpdate<Row>('users', { id: `eq.${id}` }, userRow(patch));
    return row ? toUser(row) : undefined;
  }
  const db = load();
  const u = db.users.find((x) => x.id === id);
  if (!u) return undefined;
  Object.assign(u, patch);
  persist();
  return u;
}

/* =============================== stores =============================== */

export async function findStoresByUser(userId: string): Promise<Store[]> {
  if (remote()) {
    const rows = await pgSelect<Row>('stores', { user_id: `eq.${userId}` }, { order: 'id.asc' });
    return rows.map(toStore);
  }
  return load().stores.filter((s) => s.userId === userId);
}

export async function getAllStores(): Promise<Store[]> {
  if (remote()) {
    const rows = await pgSelect<Row>('stores', undefined, { order: 'id.asc' });
    return rows.map(toStore);
  }
  return load().stores;
}

export async function findStoreByDomain(shopDomain: string): Promise<Store | undefined> {
  if (remote()) {
    const row = await pgSelectOne<Row>('stores', { shop_domain: `eq.${shopDomain}` });
    return row ? toStore(row) : undefined;
  }
  return load().stores.find((s) => s.shopDomain === shopDomain);
}

export async function findStoreById(id: string): Promise<Store | undefined> {
  if (remote()) {
    const row = await pgSelectOne<Row>('stores', { id: `eq.${id}` });
    return row ? toStore(row) : undefined;
  }
  return load().stores.find((s) => s.id === id);
}

export async function upsertStore(store: Store): Promise<Store> {
  if (remote()) {
    // shop_domain is unique, so a reinstall updates the existing row in place
    // rather than creating a duplicate store.
    const rows = await pgUpsert<Row>('stores', [storeRow(store)], 'shop_domain');
    return rows[0] ? toStore(rows[0]) : store;
  }
  const db = load();
  const existing = db.stores.find((s) => s.shopDomain === store.shopDomain);
  if (existing) {
    Object.assign(existing, store, { id: existing.id });
    persist();
    return existing;
  }
  db.stores.push(store);
  persist();
  return store;
}

export async function updateStore(id: string, patch: Partial<Store>): Promise<Store | undefined> {
  if (remote()) {
    const row = await pgUpdate<Row>('stores', { id: `eq.${id}` }, storeRow({ ...patch, id: undefined }));
    return row ? toStore(row) : undefined;
  }
  const db = load();
  const s = db.stores.find((x) => x.id === id);
  if (!s) return undefined;
  Object.assign(s, patch, { id: s.id });
  persist();
  return s;
}

/**
 * Revoke a store's Shopify access when the merchant removes the app.
 *
 * Clears the offline token rather than deleting the row. Every surface derives
 * "connected" from `Boolean(store.accessToken)` (/api/account, /api/alerts,
 * /api/auth/me) and `runPipeline` gates ingestion on it, so nulling the token
 * both stops every Admin API call and flips the dashboard to "Not connected" —
 * while keeping the metric history in case the merchant reinstalls.
 *
 * The refresh token goes with it. Shopify revokes it on uninstall, so leaving it
 * behind would keep a dead credential on the row and let a stale expiry look
 * like a live connection.
 */
export async function disconnectStore(id: string): Promise<Store | undefined> {
  if (remote()) {
    const row = await pgUpdate<Row>(
      'stores',
      { id: `eq.${id}` },
      { access_token: null, refresh_token: null, token_expires_at: null },
    );
    return row ? toStore(row) : undefined;
  }
  const db = load();
  const s = db.stores.find((x) => x.id === id);
  if (!s) return undefined;
  s.accessToken = undefined;
  s.refreshToken = undefined;
  s.tokenExpiresAt = undefined;
  persist();
  return s;
}

/* =============================== metrics =============================== */

export async function getMetrics(storeId: string): Promise<MetricPoint[]> {
  if (remote()) {
    const rows = await pgSelect<Row>(
      'metric_points',
      { store_id: `eq.${storeId}` },
      { order: 'date.asc' },
    );
    return rows.map(toPoint);
  }
  return load().metrics[storeId] ?? [];
}

/** Merge points by date (upsert), keeping the series sorted ascending. */
export async function upsertMetrics(storeId: string, points: MetricPoint[]): Promise<void> {
  if (!points.length) return;
  if (remote()) {
    await pgUpsert(
      'metric_points',
      points.map((p) => ({
        store_id: storeId,
        date: p.date,
        revenue: p.revenue,
        orders: p.orders,
        refunds: p.refunds,
        refund_amount: p.refundAmount,
        sessions: p.sessions ?? null,
        conversion_rate: p.conversionRate ?? null,
        ad_spend: p.adSpend ?? null,
      })),
      'store_id,date',
    );
    return;
  }
  const db = load();
  const byDate = new Map<string, MetricPoint>();
  for (const p of db.metrics[storeId] ?? []) byDate.set(p.date, p);
  for (const p of points) byDate.set(p.date, { ...byDate.get(p.date), ...p });
  db.metrics[storeId] = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
  persist();
}

/* =============================== alerts =============================== */

export async function insertAlert(alert: Alert): Promise<Alert> {
  if (remote()) {
    const row = await pgInsert<Row>('alerts', {
      id: alert.id,
      store_id: alert.storeId,
      created_at: alert.createdAt,
      metric: alert.metric,
      current_value: alert.currentValue,
      baseline_value: alert.baselineValue,
      delta_pct: alert.deltaPct,
      severity: alert.severity,
      cause: alert.cause ?? null,
      confidence: alert.confidence ?? null,
      analysis_source: alert.analysisSource ?? null,
      action: alert.action ?? null,
      channels_sent: alert.channelsSent,
    });
    return toAlert(row);
  }
  load().alerts.unshift(alert);
  persist();
  return alert;
}

export async function getAlerts(storeId: string, limit = 20): Promise<Alert[]> {
  if (remote()) {
    const rows = await pgSelect<Row>(
      'alerts',
      { store_id: `eq.${storeId}` },
      { order: 'created_at.desc', limit },
    );
    return rows.map(toAlert);
  }
  return load().alerts.filter((a) => a.storeId === storeId).slice(0, limit);
}

export async function recentAlertExists(
  storeId: string,
  metric: string,
  withinMs: number,
): Promise<boolean> {
  const since = new Date(Date.now() - withinMs).toISOString();
  if (remote()) {
    const row = await pgSelectOne<Row>('alerts', {
      store_id: `eq.${storeId}`,
      metric: `eq.${metric}`,
      created_at: `gte.${since}`,
    }, { select: 'id' });
    return Boolean(row);
  }
  const sinceMs = Date.parse(since);
  return load().alerts.some(
    (a) => a.storeId === storeId && a.metric === metric && Date.parse(a.createdAt) >= sinceMs,
  );
}

/* ============================= rate limits ============================= */

/**
 * Increment the fixed-window counter for `bucket` and return the new count.
 *
 * Remote (production) path: one atomic Postgres statement via the
 * `bump_rate_limit` RPC (schema.sql) — the read-modify-write runs inside the
 * database, so concurrent requests spread across function instances cannot both
 * observe a below-limit count and slip through.
 *
 * File path (dev/CI): the counter is persisted in the JSON store, which is the
 * same single-instance store every other dev operation already uses. This is
 * deliberately *not* a process-local Map — but note the file backend is dev/CI
 * only (env.ts refuses it in production), so it is never the production limiter.
 */
export async function bumpRateLimit(bucket: string, windowStart: Date): Promise<number> {
  const iso = windowStart.toISOString();
  if (remote()) {
    const count = await pgRpc<number>('bump_rate_limit', { p_key: bucket, p_window_start: iso });
    return num(count);
  }
  const db = load();
  const existing = db.rateLimits.find((r) => r.bucket === bucket && r.windowStart === iso);
  if (existing) {
    existing.count += 1;
    persist();
    return existing.count;
  }
  db.rateLimits.push({ bucket, windowStart: iso, count: 1 });
  persist();
  return 1;
}

/**
 * Delete rate-limit windows that closed before `before`, returning how many rows
 * were removed.
 *
 * Every login and signup attempt writes a row and nothing else ever clears them,
 * so without this the table grows without bound. The daily sweep calls it.
 *
 * The caller passes a cutoff at least a full day in the past
 * (`RATE_LIMIT_RETENTION_MS`) while the longest window is one hour, so a window
 * that is still counting can never be eligible — pruning cannot hand anyone a
 * fresh allowance.
 */
export async function pruneRateLimits(before: Date): Promise<number> {
  const iso = before.toISOString();
  if (remote()) {
    return pgDelete('rate_limits', { window_start: `lt.${iso}` });
  }
  const db = load();
  // Stored window starts are fixed-width UTC ISO strings, so a lexicographic
  // comparison orders them correctly without parsing each one.
  const keep = db.rateLimits.filter((r) => r.windowStart >= iso);
  const removed = db.rateLimits.length - keep.length;
  if (removed) {
    db.rateLimits = keep;
    persist();
  }
  return removed;
}
