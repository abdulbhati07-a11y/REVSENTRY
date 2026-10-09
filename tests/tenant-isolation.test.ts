/**
 * Priority 5 — tenant isolation.
 *
 * Two users with their own store, metrics and alerts live side by side in one
 * isolated temp database. Every assertion below is made against the *server*
 * boundary — the route handlers and the repository — never against UI gating,
 * because a UI check is not an authorization check.
 *
 * The recurring theme: the routes derive the store from the session
 * (`findStoresByUser(user.id)[0]`) and never from client input, so a
 * client-supplied store or user id must be inert.
 */

import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Alert, MetricPoint, Store, User } from '@/lib/server/types';
import { TEST_SESSION_SECRET, cleanupTempDirs, resetEnv } from './helpers/support';

afterAll(cleanupTempDirs);

const jar = vi.hoisted(() => ({ token: undefined as string | undefined }));

vi.mock('next/headers', () => ({
  cookies: () => ({
    get: (name: string) =>
      jar.token !== undefined && name === 'revsentry_session'
        ? { name, value: jar.token }
        : undefined,
  }),
}));

beforeEach(() => {
  jar.token = undefined;
  resetEnv({ NODE_ENV: 'test', SESSION_SECRET: TEST_SESSION_SECRET });
});

/* ------------------------------- fixtures -------------------------------- */

const TENANT_A = { userId: 'user-a', storeId: 'store-a', domain: 'alpha.myshopify.com' };
const TENANT_B = { userId: 'user-b', storeId: 'store-b', domain: 'bravo.myshopify.com' };

function makeUser({ userId }: { userId: string }): User {
  return {
    id: userId,
    email: `${userId}@example.test`,
    passwordHash: `${userId}-salt:${userId}-hash`,
    storeName: `Store ${userId}`,
    createdAt: '2026-01-01T00:00:00.000Z',
    // Entitled, so /api/alerts actually returns the tenant's rows. Detection and
    // alert history are gated on entitlement, and an unentitled tenant would
    // make these assertions pass for the wrong reason — an empty list either way.
    plan: 'GROWTH',
    subscriptionStatus: 'active',
    alertEmail: `${userId}@alerts.test`,
  };
}

function makeStore({ userId, storeId, domain }: (typeof TENANT_A)): Store {
  return {
    id: storeId,
    userId,
    shopDomain: domain,
    accessToken: `${storeId}-token`,
    installedAt: '2026-01-01T00:00:00.000Z',
    dropThresholdPct: 12,
  };
}

function makePoint(date: string, revenue: number): MetricPoint {
  return { date, revenue, orders: 10, refunds: 0, refundAmount: 0, sessions: 1000 };
}

function makeAlert(storeId: string, metric: string): Alert {
  return {
    id: `${storeId}-${metric}`,
    storeId,
    createdAt: new Date().toISOString(),
    metric,
    currentValue: 1,
    baselineValue: 2,
    deltaPct: -50,
    severity: 'critical',
    channelsSent: [],
  };
}

/** Seed both tenants and return their records. */
async function seedTwoTenants() {
  const db = await import('@/lib/server/db');

  const a = makeUser(TENANT_A);
  const b = makeUser(TENANT_B);
  await db.insertUser(a);
  await db.insertUser(b);

  const storeA = makeStore(TENANT_A);
  const storeB = makeStore(TENANT_B);
  await db.upsertStore(storeA);
  await db.upsertStore(storeB);

  await db.upsertMetrics(storeA.id, [makePoint('2026-02-01', 1000)]);
  await db.upsertMetrics(storeB.id, [makePoint('2026-02-01', 9999)]);

  await db.insertAlert(makeAlert(storeA.id, 'ALPHA-ONLY'));
  await db.insertAlert(makeAlert(storeB.id, 'BRAVO-ONLY'));

  return { a, b, storeA, storeB };
}

async function signIn(userId: string): Promise<void> {
  const { createSessionToken } = await import('@/lib/server/auth');
  jar.token = createSessionToken(userId);
}

/* ========================= repository-level isolation ===================== */

describe('repository — tenant scoping', () => {
  it('findStoresByUser returns only that user stores', async () => {
    const db = await import('@/lib/server/db');
    await seedTwoTenants();

    expect((await db.findStoresByUser(TENANT_A.userId)).map((s) => s.id)).toEqual([TENANT_A.storeId]);
    expect((await db.findStoresByUser(TENANT_B.userId)).map((s) => s.id)).toEqual([TENANT_B.storeId]);
  });

  it('getAlerts is scoped to the requested store', async () => {
    const db = await import('@/lib/server/db');
    await seedTwoTenants();

    const alertsA = await db.getAlerts(TENANT_A.storeId);
    const alertsB = await db.getAlerts(TENANT_B.storeId);

    expect(alertsA.map((x) => x.metric)).toEqual(['ALPHA-ONLY']);
    expect(alertsB.map((x) => x.metric)).toEqual(['BRAVO-ONLY']);
  });

  it('getMetrics is scoped to the requested store', async () => {
    const db = await import('@/lib/server/db');
    await seedTwoTenants();

    expect((await db.getMetrics(TENANT_A.storeId))[0].revenue).toBe(1000);
    expect((await db.getMetrics(TENANT_B.storeId))[0].revenue).toBe(9999);
  });

  it('recentAlertExists does not match across stores', async () => {
    const db = await import('@/lib/server/db');
    await seedTwoTenants();

    // The dedupe probe for A's store must not be satisfied by B's alert.
    expect(await db.recentAlertExists(TENANT_A.storeId, 'BRAVO-ONLY', 6 * 3600_000)).toBe(false);
    expect(await db.recentAlertExists(TENANT_A.storeId, 'ALPHA-ONLY', 6 * 3600_000)).toBe(true);
  });

  it('updateStore only mutates the addressed store', async () => {
    const db = await import('@/lib/server/db');
    const { storeA, storeB } = await seedTwoTenants();

    await db.updateStore(storeA.id, { dropThresholdPct: 5 });

    expect((await db.findStoreById(storeA.id))?.dropThresholdPct).toBe(5);
    expect((await db.findStoreById(storeB.id))?.dropThresholdPct).toBe(12);
  });
});

/* ============================ route-level isolation ======================= */

describe('routes — a session sees exactly one tenant', () => {
  it('/api/alerts returns only the caller own alerts', async () => {
    await seedTwoTenants();
    await signIn(TENANT_A.userId);
    const { GET } = await import('@/app/api/alerts/route');

    const body = await (await GET()).json();
    expect(body.alerts.map((a: Alert) => a.metric)).toEqual(['ALPHA-ONLY']);
    expect(JSON.stringify(body)).not.toContain('BRAVO-ONLY');
  });

  it('/api/alerts for tenant B returns only B data', async () => {
    await seedTwoTenants();
    await signIn(TENANT_B.userId);
    const { GET } = await import('@/app/api/alerts/route');

    const body = await (await GET()).json();
    expect(body.alerts.map((a: Alert) => a.metric)).toEqual(['BRAVO-ONLY']);
    expect(JSON.stringify(body)).not.toContain('ALPHA-ONLY');
  });

  it('/api/account reflects the caller own store', async () => {
    await seedTwoTenants();

    await signIn(TENANT_A.userId);
    let body = await (await import('@/app/api/account/route')).GET().then((r) => r.json());
    expect(body.store.shopDomain).toBe(TENANT_A.domain);

    await signIn(TENANT_B.userId);
    body = await (await import('@/app/api/account/route')).GET().then((r) => r.json());
    expect(body.store.shopDomain).toBe(TENANT_B.domain);
  });

  it('/api/account PATCH ignores a client-supplied store or user id', async () => {
    const db = await import('@/lib/server/db');
    await seedTwoTenants();
    await signIn(TENANT_A.userId);

    const { PATCH } = await import('@/app/api/account/route');
    const req = new Request('http://localhost/api/account', {
      method: 'PATCH',
      // Every field here is an attempt to redirect the write at tenant B.
      body: JSON.stringify({
        dropThresholdPct: 5,
        storeId: TENANT_B.storeId,
        userId: TENANT_B.userId,
        id: TENANT_B.storeId,
        alertEmail: 'new@example.test',
      }),
    });
    expect((await PATCH(req)).status).toBe(200);

    // A's store took the write...
    expect((await db.findStoreById(TENANT_A.storeId))?.dropThresholdPct).toBe(5);
    // ...and B's store is untouched.
    expect((await db.findStoreById(TENANT_B.storeId))?.dropThresholdPct).toBe(12);

    // Same for user records.
    expect((await db.findUserById(TENANT_A.userId))?.alertEmail).toBe('new@example.test');
    expect((await db.findUserById(TENANT_B.userId))?.alertEmail).toBe('user-b@alerts.test');
  });

  it('/api/account PATCH cannot blank another tenant by id', async () => {
    const db = await import('@/lib/server/db');
    await seedTwoTenants();
    await signIn(TENANT_A.userId);

    const { PATCH } = await import('@/app/api/account/route');
    const req = new Request('http://localhost/api/account', {
      method: 'PATCH',
      body: JSON.stringify({ alertEmail: '', alertPhone: '' }),
    });
    await PATCH(req);

    expect((await db.findUserById(TENANT_A.userId))?.alertEmail).toBe('');
    expect((await db.findUserById(TENANT_B.userId))?.alertEmail).toBe('user-b@alerts.test');
  });

  it('/api/dashboard is built from the caller own store, never a neighbour', async () => {
    await seedTwoTenants();
    await signIn(TENANT_A.userId);
    const { computeDashboard } = await import('@/lib/server/metrics');
    const expected = await computeDashboard(
      (await (await import('@/lib/server/db')).findStoreById(TENANT_A.storeId))!,
      'Store user-a',
    );

    const { GET } = await import('@/app/api/dashboard/route');
    expect(await (await GET()).json()).toEqual(JSON.parse(JSON.stringify(expected)));
  });

  it('a session for a user with no store gets an empty result, not someone else data', async () => {
    const db = await import('@/lib/server/db');
    await seedTwoTenants();
    await db.insertUser(makeUser({ userId: 'user-c' }));
    await signIn('user-c');

    const alerts = await (await import('@/app/api/alerts/route')).GET().then((r) => r.json());
    expect(alerts).toEqual({ alerts: [], connected: false, entitled: true });

    const account = await (await import('@/app/api/account/route')).GET().then((r) => r.json());
    expect(account.store).toBeNull();
    expect(JSON.stringify(account)).not.toContain('myshopify.com');
  });

  it('a session for a deleted user resolves to anonymous, not to a stale record', async () => {
    await seedTwoTenants();
    const { createSessionToken } = await import('@/lib/server/auth');
    jar.token = createSessionToken('user-does-not-exist');

    const { GET } = await import('@/app/api/account/route');
    expect((await GET()).status).toBe(401);
  });
});
