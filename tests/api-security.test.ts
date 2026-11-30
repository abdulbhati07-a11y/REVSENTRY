/**
 * Priority 4 — API route security.
 *
 * Two surfaces are covered:
 *
 *   1. /api/detect — the cron sweep, on both verbs. It must be unreachable
 *      without the shared secret in production, and must fail *closed* (503)
 *      when no secret is configured there, since an open endpoint would let
 *      anyone burn Shopify API quota and fire real customer alerts. Vercel
 *      Cron sends GET while every other scheduler sends POST, so both are
 *      driven through the same authentication and the same pipeline.
 *   2. The authenticated JSON routes (/api/alerts, /api/account, /api/dashboard)
 *      — every one of them must reject an anonymous request.
 *
 * NextResponse is the real implementation; only `next/headers` is stubbed, so
 * `cookies()` can be driven outside a request scope. Nothing here touches the
 * network: the seeded data lives in a throwaway temp directory and every store
 * list is empty, so the pipeline never runs.
 */

import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MetricPoint, User } from '@/lib/server/types';
import {
  TEST_PADDLE_ENV,
  TEST_SESSION_SECRET,
  TEST_SUPABASE_ENV,
  cleanupTempDirs,
  days,
  mockFetch,
  resetEnv,
} from './helpers/support';

afterAll(cleanupTempDirs);

function recentDays(count: number, at: (index: number) => Partial<MetricPoint>) {
  return days(count, at).map((p, i) => ({ ...p, date: new Date(Date.now() - (count - i) * 86400_000).toISOString().slice(0, 10) }));
}

/**
 * Stand-in for the signed session cookie. `vi.hoisted` lets the `vi.mock`
 * factory below close over it despite the mock being hoisted above the imports.
 */
const jar = vi.hoisted(() => ({ token: undefined as string | undefined }));

vi.mock('next/headers', () => ({
  cookies: () => ({
    get: (name: string) =>
      jar.token !== undefined && name === 'revsentry_session'
        ? { name, value: jar.token }
        : undefined,
  }),
}));

/** Signed-in-by-default env: a real session secret, no integrations enabled. */
function bootEnv(overrides: Record<string, string | undefined> = {}) {
  jar.token = undefined;
  resetEnv({ NODE_ENV: 'test', SESSION_SECRET: TEST_SESSION_SECRET, ...overrides });
}

async function seedUser(overrides: Partial<User> = {}): Promise<User> {
  const db = await import('@/lib/server/db');
  const user: User = {
    id: 'user-a',
    email: 'a@example.test',
    passwordHash: 'salt:hash',
    storeName: 'Store A',
    createdAt: '2026-01-01T00:00:00.000Z',
    subscriptionStatus: 'none',
    ...overrides,
  };
  await db.insertUser(user);
  return user;
}

/** Sign a real session cookie for `userId` and install it in the jar. */
async function signIn(userId: string): Promise<void> {
  const { createSessionToken } = await import('@/lib/server/auth');
  jar.token = createSessionToken(userId);
}

/* ============================== /api/detect =============================== */

describe('POST /api/detect — cron authentication', () => {
  const post = (headers: Record<string, string> = {}) =>
    new Request('http://localhost/api/detect', { method: 'POST', headers });

  it('fails closed with 503 in production when CRON_SECRET is unset', async () => {
    bootEnv({
      NODE_ENV: 'production',
      SESSION_SECRET: TEST_SESSION_SECRET,
      ...TEST_SUPABASE_ENV,
      ...TEST_PADDLE_ENV,
      CRON_SECRET: undefined,
    });
    const { POST } = await import('@/app/api/detect/route');

    const res = await POST(post());
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ error: expect.stringContaining('CRON_SECRET') });
  });

  it('refuses even a plausible bearer token when no secret is configured', async () => {
    bootEnv({
      NODE_ENV: 'production',
      SESSION_SECRET: TEST_SESSION_SECRET,
      ...TEST_SUPABASE_ENV,
      ...TEST_PADDLE_ENV,
      CRON_SECRET: undefined,
    });
    const { POST } = await import('@/app/api/detect/route');

    // There is nothing to compare against, so no header may be treated as valid.
    const res = await POST(post({ authorization: 'Bearer anything-at-all' }));
    expect(res.status).toBe(503);
  });

  it('rejects a missing Authorization header with 401', async () => {
    bootEnv({ CRON_SECRET: 'test-only-cron-secret' });
    const { POST } = await import('@/app/api/detect/route');

    expect((await POST(post())).status).toBe(401);
  });

  it('rejects an incorrect bearer token with 401', async () => {
    bootEnv({ CRON_SECRET: 'test-only-cron-secret' });
    const { POST } = await import('@/app/api/detect/route');

    expect((await POST(post({ authorization: 'Bearer wrong-secret' }))).status).toBe(401);
    // Right secret, wrong scheme.
    expect((await POST(post({ authorization: 'test-only-cron-secret' }))).status).toBe(401);
    // Right secret, wrong prefix.
    expect((await POST(post({ authorization: 'Basic test-only-cron-secret' }))).status).toBe(401);
  });

  it('allows the sweep with the correct bearer token', async () => {
    bootEnv({ CRON_SECRET: 'test-only-cron-secret' });
    const { POST } = await import('@/app/api/detect/route');

    const res = await POST(post({ authorization: 'Bearer test-only-cron-secret' }));
    expect(res.status).toBe(200);
    // No stores are seeded, so the sweep is a no-op — and never hits the network.
    expect(await res.json()).toEqual({ ran: 0, results: [] });
  });

  it('stays callable in development without a secret', async () => {
    bootEnv({ NODE_ENV: 'test', CRON_SECRET: undefined });
    const { POST } = await import('@/app/api/detect/route');

    // Deliberate: local dev can exercise the sweep without configuring a cron.
    expect((await POST(post())).status).toBe(200);
  });
});

/* ====================== /api/detect — GET (Vercel Cron) =================== */

describe('GET /api/detect — Vercel Cron verb', () => {
  const get = (headers: Record<string, string> = {}) =>
    new Request('http://localhost/api/detect', { method: 'GET', headers });

  /** A store whose final day collapses, so detection has something to find. */
  async function seedStoreWithDrop() {
    const db = await import('@/lib/server/db');
    const store = await db.upsertStore({
      id: 'store-a',
      userId: 'user-a',
      shopDomain: 'alpha.myshopify.com',
      dropThresholdPct: 12,
    });
    await db.upsertMetrics(
      store.id,
      recentDays(8, (i) => ({ revenue: i < 7 ? 1000 : 700, orders: i < 7 ? 100 : 70 })),
    );
    return store;
  }

  it('fails closed with 503 in production when CRON_SECRET is unset', async () => {
    bootEnv({
      NODE_ENV: 'production',
      SESSION_SECRET: TEST_SESSION_SECRET,
      ...TEST_SUPABASE_ENV,
      ...TEST_PADDLE_ENV,
      CRON_SECRET: undefined,
    });
    const { GET } = await import('@/app/api/detect/route');

    const res = await GET(get());
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ error: expect.stringContaining('CRON_SECRET') });
  });

  it('rejects a missing Authorization header with 401', async () => {
    bootEnv({ CRON_SECRET: 'test-only-cron-secret' });
    const { GET } = await import('@/app/api/detect/route');

    expect((await GET(get())).status).toBe(401);
  });

  it('rejects an incorrect bearer token with 401', async () => {
    bootEnv({ CRON_SECRET: 'test-only-cron-secret' });
    const { GET } = await import('@/app/api/detect/route');

    expect((await GET(get({ authorization: 'Bearer wrong-secret' }))).status).toBe(401);
    // Right secret, wrong scheme / wrong prefix — neither may be accepted.
    expect((await GET(get({ authorization: 'test-only-cron-secret' }))).status).toBe(401);
    expect((await GET(get({ authorization: 'Basic test-only-cron-secret' }))).status).toBe(401);
  });

  it('cannot be triggered anonymously in production even once a secret is set', async () => {
    bootEnv({
      NODE_ENV: 'production',
      SESSION_SECRET: TEST_SESSION_SECRET,
      ...TEST_SUPABASE_ENV,
      ...TEST_PADDLE_ENV,
      CRON_SECRET: 'test-only-cron-secret',
    });
    const { GET } = await import('@/app/api/detect/route');

    // The verb grants no trust: GET is authenticated exactly like POST.
    expect((await GET(get())).status).toBe(401);
  });

  it('runs the same authenticated sweep as POST with the correct bearer', async () => {
    const { calls } = mockFetch(() => ({ body: [] }));
    bootEnv({ CRON_SECRET: 'test-only-cron-secret' });
    // Monitoring is gated on entitlement, so the owner has to be a paying
    // account for the sweep to reach detection at all.
    await seedUser({ plan: 'GROWTH', subscriptionStatus: 'active' });
    await seedStoreWithDrop();
    const { GET, POST } = await import('@/app/api/detect/route');

    // GET reaches the real pipeline: two metrics tripped, so two alerts written.
    const first = await GET(get({ authorization: 'Bearer test-only-cron-secret' }));
    expect(first.status).toBe(200);
    expect(await first.json()).toEqual({
      ran: 1,
      results: [{ store: 'alpha.myshopify.com', ingestedDays: 0, signals: 2, alerts: 2 }],
    });

    // POST drives that same handler, so the alerts GET just wrote now dedupe.
    // That is the proof the two verbs share one implementation rather than
    // having drifted into two copies.
    const second = await POST(
      new Request('http://localhost/api/detect', {
        method: 'POST',
        headers: { authorization: 'Bearer test-only-cron-secret' },
      }),
    );
    expect(second.status).toBe(200);
    expect((await second.json()).results[0].alerts).toBe(0);

    // No integration is configured, so nothing may have been fetched.
    expect(calls).toHaveLength(0);
  });

  it('keeps a failing store from aborting the sweep, and preserves the error shape', async () => {
    // The remote backend is the interesting case: one store's read fails the way
    // a transient PostgREST error would, while a healthy store still completes.
    const storeRow = (id: string, domain: string) => ({
      id,
      user_id: `owner-${id}`,
      shop_domain: domain,
      access_token: null,
      installed_at: null,
      drop_threshold_pct: 12,
    });
    const pointRows = recentDays(8, (i) => ({
      revenue: i < 7 ? 1000 : 700,
      orders: i < 7 ? 100 : 70,
    })).map((p) => ({ ...p, refund_amount: 0, sessions: null, ad_spend: null }));

    mockFetch((url, init) => {
      if (url.includes('/rest/v1/stores')) {
        return { body: [storeRow('s-ok', 'ok.myshopify.com'), storeRow('s-bad', 'bad.myshopify.com')] };
      }
      if (url.includes('/rest/v1/metric_points')) {
        return url.includes('s-bad') ? { status: 500, body: 'upstream exploded' } : { body: pointRows };
      }
      if (url.includes('/rest/v1/alerts')) {
        return init.method === 'POST'
          ? { status: 201, body: [JSON.parse(String(init.body))] }
          : { body: [] };
      }
      if (url.includes('/rest/v1/users')) {
        // Detection is gated on entitlement, so the healthy store's owner has to
        // be a paying account for this test to be about error isolation at all.
        // `s-bad` never gets this far — its metric read fails first.
        return {
          body: [
            {
              id: 'owner-s-ok',
              email: 'owner@example.test',
              password_hash: 'salt:hash',
              store_name: 'OK Store',
              created_at: '2026-01-01T00:00:00.000Z',
              plan: 'GROWTH',
              subscription_status: 'active',
            },
          ],
        };
      }
      return { body: [] };
    });

    bootEnv({ CRON_SECRET: 'test-only-cron-secret', ...TEST_SUPABASE_ENV });
    const { GET } = await import('@/app/api/detect/route');

    const res = await GET(get({ authorization: 'Bearer test-only-cron-secret' }));
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.ran).toBe(2);
    // The healthy store still ran to completion…
    expect(body.results[0]).toEqual({
      store: 'ok.myshopify.com',
      ingestedDays: 0,
      signals: 2,
      alerts: 2,
    });
    // …and the broken one is reported per-store, not thrown. Same shape as POST.
    expect(body.results[1].store).toBe('bad.myshopify.com');
    expect(body.results[1].error).toBeTypeOf('string');
    expect(body.results[1].alerts).toBeUndefined();
  });

  it('stays callable in development without a secret', async () => {
    bootEnv({ NODE_ENV: 'test', CRON_SECRET: undefined });
    const { GET } = await import('@/app/api/detect/route');

    // Deliberate, and unchanged from POST: local dev can exercise the sweep
    // without configuring a cron.
    expect((await GET(get())).status).toBe(200);
  });
});

/* ========================= protected API routes =========================== */

describe('authenticated routes — anonymous requests', () => {
  const routes = [
    ['/api/alerts', '@/app/api/alerts/route', 'GET'],
    ['/api/account', '@/app/api/account/route', 'GET'],
  ] as const;

  beforeEach(() => bootEnv());

  it.each(routes)('%s rejects an unauthenticated GET with 401', async (_path, specifier, method) => {
    const handler = (await import(/* @vite-ignore */ specifier))[method];
    const res = await handler();
    expect(res.status).toBe(401);
  });

  it('/api/account rejects an unauthenticated PATCH with 401', async () => {
    const { PATCH } = await import('@/app/api/account/route');
    const req = new Request('http://localhost/api/account', {
      method: 'PATCH',
      body: JSON.stringify({ alertEmail: 'attacker@example.test' }),
    });
    const res = await PATCH(req);
    expect(res.status).toBe(401);
  });

  it('treats an invalid session cookie as anonymous', async () => {
    jar.token = 'forged.body';
    const { GET } = await import('@/app/api/account/route');
    expect((await GET()).status).toBe(401);
  });

  it('treats an expired session cookie as anonymous', async () => {
    const { createHmac } = await import('node:crypto');
    const body = Buffer.from(
      JSON.stringify({ uid: 'user-a', exp: Date.now() - 1_000 }),
    ).toString('base64url');
    const sig = createHmac('sha256', TEST_SESSION_SECRET).update(body).digest('base64url');
    jar.token = `${body}.${sig}`;

    const { GET } = await import('@/app/api/account/route');
    expect((await GET()).status).toBe(401);
  });

  it('/api/dashboard serves the public demo payload when signed out', async () => {
    // Documented behaviour, not a leak: this powers the marketing dashboard and
    // contains no per-user data.
    const { GET } = await import('@/app/api/dashboard/route');
    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toBeTypeOf('object');
    expect(JSON.stringify(body)).not.toContain('@example.test');
  });
});

describe('authenticated routes — signed in', () => {
  beforeEach(() => bootEnv());

  it('/api/alerts returns the caller own alerts and connection flag', async () => {
    await seedUser();
    await signIn('user-a');
    const { GET } = await import('@/app/api/alerts/route');

    const res = await GET();
    expect(res.status).toBe(200);
    // `seedUser` defaults to subscriptionStatus 'none' with no plan, so this is
    // also the gate's shape: an unentitled account is told so, and its alert
    // history is withheld rather than returned empty-but-unexplained.
    expect(await res.json()).toEqual({ alerts: [], connected: false, entitled: false });
  });

  it('/api/alerts reports an entitled account as entitled', async () => {
    await seedUser({ plan: 'GROWTH', subscriptionStatus: 'active' });
    await signIn('user-a');
    const { GET } = await import('@/app/api/alerts/route');

    expect(await (await GET()).json()).toEqual({
      alerts: [],
      connected: false,
      entitled: true,
    });
  });

  it('/api/alerts reports a lapsed account with a store as paused, not empty', async () => {
    const db = await import('@/lib/server/db');
    await seedUser({ plan: 'GROWTH', subscriptionStatus: 'canceled' });
    await db.upsertStore({
      id: 'store-a',
      userId: 'user-a',
      shopDomain: 'alpha.myshopify.com',
      accessToken: 'shpat_still_installed',
      dropThresholdPct: 12,
    });
    await signIn('user-a');
    const { GET } = await import('@/app/api/alerts/route');

    // Still installed, no longer paying: connected stays true (the merchant has
    // not uninstalled) while entitled is false. /alerts branches on exactly this
    // pair to say monitoring is paused rather than show an empty log.
    expect(await (await GET()).json()).toEqual({
      alerts: [],
      connected: true,
      entitled: false,
    });
  });

  it('/api/account returns the caller own settings', async () => {
    await seedUser({ alertEmail: 'alerts@example.test', plan: 'GROWTH' });
    await signIn('user-a');
    const { GET } = await import('@/app/api/account/route');

    const body = await (await GET()).json();
    expect(body).toMatchObject({
      email: 'a@example.test',
      storeName: 'Store A',
      plan: 'GROWTH',
      alertEmail: 'alerts@example.test',
    });
  });

  it('/api/account never echoes the password hash', async () => {
    await seedUser();
    await signIn('user-a');
    const { GET } = await import('@/app/api/account/route');

    expect(JSON.stringify(await (await GET()).json())).not.toContain('salt:hash');
  });
});
