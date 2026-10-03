/**
 * /api/shopify/callback — install ownership and failure handling.
 *
 * Two behaviours are covered, both of which were reachable in production and
 * neither of which had any test:
 *
 *   1. Ownership. `stores.shop_domain` is unique globally, so before the guard
 *      a second account completing OAuth on an already-linked shop took the row
 *      over — and its metric and alert history with it. The guard must refuse,
 *      and must refuse *before* the merchant's one-time code is spent.
 *   2. A rejected token exchange. `exchangeToken` throws on any non-2xx; with no
 *      catch that surfaced as a raw 500. It is an expected outcome and is
 *      answered as one.
 *
 * NextResponse is real; only `next/headers` is stubbed, so `cookies()` can be
 * driven outside a request scope. Persistence is the file backend in a
 * throwaway temp directory — Supabase is deliberately NOT configured here, so
 * seeded stores are real rows rather than mocked PostgREST responses.
 */

import { createHmac } from 'node:crypto';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Store, User } from '@/lib/server/types';
import {
  TEST_SESSION_SECRET,
  TEST_SHOPIFY_SECRET,
  cleanupTempDirs,
  mockFetch,
  resetEnv,
} from './helpers/support';

afterAll(cleanupTempDirs);

/** Request cookie jar, hoisted so the mock factory below can close over it. */
const jar = vi.hoisted(() => ({
  session: undefined as string | undefined,
  state: undefined as string | undefined,
  shop: undefined as string | undefined,
}));

vi.mock('next/headers', () => ({
  cookies: () => ({
    get: (name: string) => {
      const value =
        name === 'revsentry_session'
          ? jar.session
          : name === 'shopify_state'
            ? jar.state
            : name === 'shopify_shop'
              ? jar.shop
              : undefined;
      return value === undefined ? undefined : { name, value };
    },
  }),
}));

const SHOP = 'test-store.myshopify.com';
const STATE = 'state-abc';
const ORIGINAL_TOKEN = 'shpat_original_token';

function bootEnv() {
  jar.session = undefined;
  jar.state = undefined;
  jar.shop = undefined;
  resetEnv({
    NODE_ENV: 'test',
    SESSION_SECRET: TEST_SESSION_SECRET,
    APP_URL: 'https://revsentry.org',
    SHOPIFY_API_KEY: 'test-only-shopify-api-key',
    SHOPIFY_API_SECRET: TEST_SHOPIFY_SECRET,
  });
}

async function seedUser(id: string): Promise<User> {
  const db = await import('@/lib/server/db');
  const user: User = {
    id,
    email: `${id}@example.test`,
    passwordHash: 'salt:hash',
    storeName: `Store ${id}`,
    createdAt: '2026-01-01T00:00:00.000Z',
    subscriptionStatus: 'none',
  };
  await db.insertUser(user);
  return user;
}

async function seedStore(userId: string): Promise<Store> {
  const db = await import('@/lib/server/db');
  const store: Store = {
    id: 'store-1',
    userId,
    shopDomain: SHOP,
    accessToken: ORIGINAL_TOKEN,
    installedAt: '2026-01-01T00:00:00.000Z',
    dropThresholdPct: 12,
  };
  await db.upsertStore(store);
  return store;
}

async function signIn(userId: string): Promise<void> {
  const { createSessionToken } = await import('@/lib/server/auth');
  jar.session = createSessionToken(userId);
}

/** The state cookies `/api/shopify/install` would have set. */
function presentStateCookies(): void {
  jar.state = STATE;
  jar.shop = SHOP;
}

/** A callback URL signed exactly the way Shopify signs one. */
function signedCallbackUrl(): string {
  const params: Record<string, string> = {
    code: 'test-code',
    shop: SHOP,
    state: STATE,
    timestamp: '1767225600',
  };
  const message = Object.entries(params)
    .map(([key, value]) => `${key}=${value}`)
    .sort()
    .join('&');
  const hmac = createHmac('sha256', TEST_SHOPIFY_SECRET).update(message).digest('hex');
  return `https://revsentry.org/api/shopify/callback?${new URLSearchParams({ ...params, hmac })}`;
}

beforeEach(bootEnv);

describe('GET /api/shopify/callback — store ownership', () => {
  it('refuses to hand an already-linked store to a different account', async () => {
    await seedUser('owner-a');
    await seedUser('other-b');
    await seedStore('owner-a');
    await signIn('other-b');
    presentStateCookies();

    const { calls } = mockFetch(() => ({ body: { access_token: 'shpat_should_never_be_used' } }));
    const { GET } = await import('@/app/api/shopify/callback/route');

    const res = await GET(new Request(signedCallbackUrl()));
    expect(res.status).toBe(409);

    // Ownership and the original token are untouched.
    const db = await import('@/lib/server/db');
    const store = await db.findStoreByDomain(SHOP);
    expect(store?.userId).toBe('owner-a');
    expect(store?.accessToken).toBe(ORIGINAL_TOKEN);

    // And the refused request never reached Shopify, so the code was not spent.
    expect(calls).toHaveLength(0);
  });

  it('lets the owning account reconnect its own store', async () => {
    await seedUser('owner-a');
    await seedStore('owner-a');
    await signIn('owner-a');
    presentStateCookies();

    mockFetch(() => ({ body: { access_token: 'shpat_rotated' } }));
    const { GET } = await import('@/app/api/shopify/callback/route');

    const res = await GET(new Request(signedCallbackUrl()));
    expect(res.status).toBe(307);

    const db = await import('@/lib/server/db');
    const store = await db.findStoreByDomain(SHOP);
    expect(store?.userId).toBe('owner-a');
    expect(store?.accessToken).toBe('shpat_rotated');
    expect(store?.id).toBe('store-1');
  });

  it('lets a first-time install claim an unlinked shop', async () => {
    await seedUser('fresh-c');
    await signIn('fresh-c');
    presentStateCookies();

    mockFetch(() => ({ body: { access_token: 'shpat_first_install' } }));
    const { GET } = await import('@/app/api/shopify/callback/route');

    const res = await GET(new Request(signedCallbackUrl()));
    expect(res.status).toBe(307);

    const db = await import('@/lib/server/db');
    const store = await db.findStoreByDomain(SHOP);
    expect(store?.userId).toBe('fresh-c');
  });
});

describe('GET /api/shopify/callback — failure handling', () => {
  it('answers 502, not 500, when Shopify rejects the code', async () => {
    await seedUser('owner-a');
    await signIn('owner-a');
    presentStateCookies();

    mockFetch(() => ({ status: 401, body: { error: 'invalid_request' } }));
    const { GET } = await import('@/app/api/shopify/callback/route');

    const res = await GET(new Request(signedCallbackUrl()));
    expect(res.status).toBe(502);
  });

  it('rejects an unsigned callback before any work', async () => {
    await seedUser('owner-a');
    await signIn('owner-a');
    presentStateCookies();

    const { calls } = mockFetch(() => ({ body: {} }));
    const { GET } = await import('@/app/api/shopify/callback/route');

    const res = await GET(
      new Request(`https://revsentry.org/api/shopify/callback?shop=${SHOP}&code=x&state=${STATE}`),
    );
    expect(res.status).toBe(401);
    expect(calls).toHaveLength(0);
  });

  it('rejects a callback whose state does not match the cookie', async () => {
    await seedUser('owner-a');
    await signIn('owner-a');
    presentStateCookies();
    jar.state = 'a-different-state';

    const { calls } = mockFetch(() => ({ body: {} }));
    const { GET } = await import('@/app/api/shopify/callback/route');

    const res = await GET(new Request(signedCallbackUrl()));
    expect(res.status).toBe(403);
    expect(calls).toHaveLength(0);
  });
});
