/**
 * Shopify expiring offline tokens (lib/server/shopify.ts).
 *
 * Shopify retired non-expiring offline access tokens and the Admin API now
 * refuses them outright:
 *
 *   [API] Non-expiring access tokens are no longer accepted for the Admin API.
 *
 * Before this change `exchangeToken` asked for (and stored) only the access
 * token, so every install was handed a permanent token that could no longer be
 * used. The install succeeded, the dashboard said "Connected", and ingestion
 * returned nothing for the entire life of the store — invisibly, because
 * `runPipeline` swallowed the 403 into `ingestedDays: 0`.
 *
 * Covered here: the install asks for an expiring token, the refresh request is
 * shaped the way Shopify documents it, the token is renewed before it lapses, a
 * mid-request 401 is retried once, and a store holding a legacy permanent token
 * is left alone rather than sent to a refresh endpoint it has no credentials for.
 *
 * Every response is fabricated and served through mockFetch; nothing here
 * reaches the real Shopify Admin API.
 */

import { afterAll, describe, expect, it } from 'vitest';
import type { Store } from '@/lib/server/types';
import { cleanupTempDirs, mockFetch, resetEnv, type MockResponse } from './helpers/support';

afterAll(cleanupTempDirs);

const SHOP = 'tokened.myshopify.com';
const TOKEN_URL = `https://${SHOP}/admin/oauth/access_token`;

/**
 * Fresh store per call, never a shared constant: refreshing mutates the store it
 * is given (`saveOfflineToken` writes the rotated pair onto it so the rest of the
 * pass uses the new credentials), so a module-level fixture would be silently
 * renewed by whichever test ran first and leave the rest asserting against it.
 */
const expiredStore = (): Store => ({
  id: 's-expired',
  userId: 'u-1',
  shopDomain: SHOP,
  accessToken: 'shpat_stale',
  refreshToken: 'shprt_old',
  tokenExpiresAt: new Date(Date.now() - 60_000).toISOString(),
  dropThresholdPct: 12,
});

/** Its token is good for another hour. */
const freshStore = (): Store => ({
  ...expiredStore(),
  id: 's-fresh',
  accessToken: 'shpat_valid',
  tokenExpiresAt: new Date(Date.now() + 3600_000).toISOString(),
});

/** A pre-migration store: permanent token, no refresh token and no expiry. */
const legacyStore = (): Store => ({
  id: 's-legacy',
  userId: 'u-1',
  shopDomain: SHOP,
  accessToken: 'shpat_permanent',
  dropThresholdPct: 12,
});

const REFRESHED = {
  body: { access_token: 'shpat_fresh', refresh_token: 'shprt_new', expires_in: 3600 },
};

const ORDER = { created_at: new Date(Date.now() - 86400_000).toISOString(), total_price: '10.00', financial_status: 'paid', currency: 'USD' };

/** Fresh modules bound to a temp data dir, with a fetch handler installed. */
async function boot(handler: (url: string, init: RequestInit) => MockResponse) {
  resetEnv({
    NODE_ENV: 'test',
    SHOPIFY_API_KEY: 'test-only-shopify-api-key',
    SHOPIFY_API_SECRET: 'test-only-shopify-api-secret',
  });
  const { calls } = mockFetch((url, init) => {
    const result = handler(url, init);
    if (url.includes('shop.json') && (result.status ?? 200) < 300) return { body: { shop: { currency: 'USD', iana_timezone: 'UTC' } } };
    return result;
  });
  const shopify = await import('@/lib/server/shopify');
  const db = await import('@/lib/server/db');
  return { calls, db, ...shopify };
}

const isTokenCall = (url: string) => url === TOKEN_URL;
const isAdminCall = (url: string) => url.includes('/admin/api/');
const headerOf = (call: { init: RequestInit }, name: string) =>
  (call.init.headers as Record<string, string>)[name];

/* ============================== the install ============================== */

describe('exchangeToken — asking for an expiring token', () => {
  it('sends expiring=1 and keeps the refresh token Shopify returns', async () => {
    const { calls, exchangeToken } = await boot(() => ({
      body: { access_token: 'shpat_new', refresh_token: 'shprt_new', expires_in: 3600 },
    }));

    const token = await exchangeToken(SHOP, 'code-1');

    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe(TOKEN_URL);
    // Without `expiring: 1` Shopify issues the legacy permanent token that the
    // Admin API now rejects — the whole bug in one parameter.
    expect(JSON.parse(String(calls[0].body))).toMatchObject({ code: 'code-1', expiring: 1 });

    expect(token.accessToken).toBe('shpat_new');
    expect(token.refreshToken).toBe('shprt_new');
  });

  it('derives the expiry from expires_in rather than assuming an hour', async () => {
    const { exchangeToken } = await boot(() => ({
      body: { access_token: 'shpat_new', refresh_token: 'shprt_new', expires_in: 120 },
    }));

    const token = await exchangeToken(SHOP, 'code-1');

    const ttl = Date.parse(token.expiresAt!) - Date.now();
    expect(ttl).toBeGreaterThan(60_000);
    expect(ttl).toBeLessThanOrEqual(120_000);
  });

  it('invents no refresh token or expiry when Shopify answers with a legacy token', async () => {
    // A fabricated pair here would be worse than none: it would send a store with
    // no refresh token into the refresh endpoint and lose the real error.
    const { exchangeToken } = await boot(() => ({ body: { access_token: 'shpat_permanent' } }));

    const token = await exchangeToken(SHOP, 'code-1');

    expect(token).toEqual({ accessToken: 'shpat_permanent' });
    expect(token.refreshToken).toBeUndefined();
    expect(token.expiresAt).toBeUndefined();
  });

  it('still rejects a failed exchange', async () => {
    const { exchangeToken } = await boot(() => ({ status: 401, body: { error: 'invalid_request' } }));
    await expect(exchangeToken(SHOP, 'spent-code')).rejects.toThrow(/token exchange failed/);
  });
});

/* ============================ proactive refresh ========================== */

describe('Admin API calls — renewing before expiry', () => {
  it('refreshes an expired token, then calls the Admin API with the new one', async () => {
    const { calls, db, ingestOrders } = await boot((url) =>
      isTokenCall(url) ? REFRESHED : { body: { orders: [ORDER] } },
    );
    const store = expiredStore();
    await db.upsertStore(store);

    await ingestOrders({ ...store });

    expect(calls).toHaveLength(3);
    expect(calls[0].url).toBe(TOKEN_URL);
    // The refresh grant, encoded the way Shopify documents it.
    const body = String(calls[0].body);
    expect(calls[0].init.headers).toMatchObject({
      'Content-Type': 'application/x-www-form-urlencoded',
    });
    expect(body).toContain('grant_type=refresh_token');
    expect(body).toContain('refresh_token=shprt_old');

    // The Admin API call is made with the renewed token, not the stale one.
    expect(calls[1].url).toContain('/admin/api/');
    expect(headerOf(calls[1], 'X-Shopify-Access-Token')).toBe('shpat_fresh');
  });

  it('persists the rotated pair, since the old refresh token is then spent', async () => {
    const { db, ingestOrders } = await boot((url) =>
      isTokenCall(url) ? REFRESHED : { body: { orders: [ORDER] } },
    );
    const store = expiredStore();
    await db.upsertStore(store);

    // A copy, standing in for what a sweep or webhook would have loaded. Without
    // it the in-flight object and the stored row are the same reference, and this
    // would pass whether or not the write happened.
    await ingestOrders({ ...store });

    const stored = await db.findStoreById(store.id);
    expect(stored!.accessToken).toBe('shpat_fresh');
    expect(stored!.refreshToken).toBe('shprt_new');
    expect(Date.parse(stored!.tokenExpiresAt!)).toBeGreaterThan(Date.now());
  });

  it('leaves a comfortably valid token alone', async () => {
    // Refreshing on every call would rotate the refresh token needlessly and put
    // a second round trip in front of every ingestion.
    const { calls, db, ingestOrders } = await boot(() => ({ body: { orders: [ORDER] } }));
    const store = freshStore();
    await db.upsertStore(store);

    await ingestOrders({ ...store });

    expect(calls.filter((c) => isTokenCall(c.url))).toHaveLength(0);
    expect(calls.filter((c) => isAdminCall(c.url))).toHaveLength(2);
  });

  it('retries once when the token dies mid-request', async () => {
    // The recorded expiry is a claim; revocation is not. A 401 means the claim
    // was wrong, and the refresh token is the thing that can still fix it.
    let adminCalls = 0;
    const { calls, db, ingestOrders } = await boot((url) => {
      if (isTokenCall(url)) return REFRESHED;
      adminCalls += 1;
      return adminCalls === 1 ? { status: 401, body: 'unauthorized' } : { body: { orders: [ORDER] } };
    });
    const store = freshStore();
    await db.upsertStore(store);

    expect(await ingestOrders({ ...store })).toBe(46);

    expect(calls.filter((c) => isTokenCall(c.url))).toHaveLength(1);
    expect(calls.filter((c) => isAdminCall(c.url))).toHaveLength(3);
    expect(headerOf(calls[2], 'X-Shopify-Access-Token')).toBe('shpat_fresh');
  });
});

/* ========================== legacy / dead tokens ========================= */

describe('Admin API calls — tokens that cannot be renewed', () => {
  it('does not send a legacy permanent token to the refresh endpoint', async () => {
    // The production failure shape: a pre-migration store. It has no refresh
    // token, so there is nothing to refresh with — the error has to say what
    // actually happened rather than a refresh error standing in for it.
    const { calls, db, ingestOrders } = await boot(() => ({
      status: 403,
      body: { errors: 'Non-expiring access tokens are no longer accepted' },
    }));
    const store = legacyStore();
    await db.upsertStore(store);

    await expect(ingestOrders({ ...store })).rejects.toThrow(/Shopify Admin API .* → 403/);

    expect(calls.filter((c) => isTokenCall(c.url))).toHaveLength(0);
    expect(calls.filter((c) => isAdminCall(c.url))).toHaveLength(1);
  });

  it('reports a dead refresh token instead of retrying it forever', async () => {
    // Expired, so the refresh runs before the first Admin API call — the token
    // endpoint is where this dies, and no Admin request is attempted at all.
    const { calls, db, ingestOrders } = await boot((url) =>
      isTokenCall(url) ? { status: 401, body: { error: 'invalid_request' } } : { status: 401, body: 'unauthorized' },
    );
    const store = expiredStore();
    await db.upsertStore(store);

    await expect(ingestOrders({ ...store })).rejects.toThrow(/reconnect the store/);

    // One refresh attempt, no Admin API call, no loop.
    expect(calls.filter((c) => isTokenCall(c.url))).toHaveLength(1);
    expect(calls.filter((c) => isAdminCall(c.url))).toHaveLength(0);
  });
});
