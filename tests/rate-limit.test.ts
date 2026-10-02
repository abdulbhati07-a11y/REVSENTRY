/**
 * Rate limiting for the public auth endpoints (lib/server/rateLimit.ts).
 *
 * Two backends are exercised:
 *   • the local JSON store, which is what dev/CI run on — deterministic, and it
 *     is persisted rather than held in a Map, so the tests below really do drive
 *     the limiter (not a stub);
 *   • the Supabase RPC path, which is production. The atomic increment lives in
 *     SQL (schema.sql → bump_rate_limit); here the mocked store plays the role of
 *     Postgres and returns the running count, so the client's decision-making —
 *     allow below the limit, 429 above it, and a shared counter across
 *     concurrent requests — is what gets pinned.
 *
 * Nothing reaches the network: every Supabase call is intercepted by mockFetch,
 * and the local path only touches a throwaway temp directory.
 */

import { afterAll, describe, expect, it } from 'vitest';
import {
  LOGIN_RULE,
  SIGNUP_RULE,
  clientIp,
  loginBucket,
  normalizeEmail,
  signupBucket,
} from '@/lib/server/rateLimit';
import {
  TEST_SESSION_SECRET,
  TEST_SUPABASE_ENV,
  TEST_SUPABASE_URL,
  cleanupTempDirs,
  mockFetch,
  resetEnv,
  type MockResponse,
} from './helpers/support';

afterAll(cleanupTempDirs);

const LOGIN_LIMIT = LOGIN_RULE.limit;
const SIGNUP_LIMIT = SIGNUP_RULE.limit;

function loginReq(ip: string, email: string) {
  return new Request('http://localhost/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
    body: JSON.stringify({ email, password: 'irrelevant-password' }),
  });
}

function signupReq(ip: string, email: string, valid = true) {
  return new Request('http://localhost/api/auth/signup', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
    body: valid
      ? JSON.stringify({ email, password: 'correct horse battery', storeName: 'Store' })
      : 'not json at all',
  });
}

/** Local (file-store) module instances, freshly reset. */
async function loadLocal<T>(specifier: string): Promise<T> {
  resetEnv({ NODE_ENV: 'test', SESSION_SECRET: TEST_SESSION_SECRET });
  return (await import(/* @vite-ignore */ specifier)) as T;
}

/** Remote (Supabase) module instance with the given store behaviour. */
async function loadRemote<T>(
  specifier: string,
  handler: (url: string, init: RequestInit) => MockResponse,
): Promise<{ mod: T; calls: { url: string; init: RequestInit }[] }> {
  const { calls } = mockFetch(handler);
  resetEnv({ NODE_ENV: 'test', SESSION_SECRET: TEST_SESSION_SECRET, ...TEST_SUPABASE_ENV });
  const mod = (await import(/* @vite-ignore */ specifier)) as T;
  return { mod, calls };
}

type Handler = { POST: (req: Request) => Promise<Response> };
const LOGIN = '@/app/api/auth/login/route';
const SIGNUP = '@/app/api/auth/signup/route';

/** A Supabase mock whose rate-limit RPC returns a fixed count. */
const rpcReturns = (count: number) => (url: string) =>
  url.includes('/rpc/bump_rate_limit') ? { body: count } : { body: [] };

/* ========================= key normalization (pure) ======================= */

describe('rate-limit keys — normalization', () => {
  it('normalizes the client IP: first XFF entry, trimmed and lower-cased', () => {
    const ip = (headers: Record<string, string>) =>
      clientIp(new Request('http://localhost/', { headers }));
    expect(ip({ 'x-forwarded-for': '203.0.113.8, 70.41.3.18' })).toBe('203.0.113.8');
    expect(ip({ 'x-forwarded-for': '  203.0.113.8  ' })).toBe('203.0.113.8');
    expect(ip({ 'x-forwarded-for': '2001:DB8::1' })).toBe('2001:db8::1');
    // Falls back to x-real-ip, and to a constant when neither is present.
    expect(ip({ 'x-real-ip': '203.0.113.9' })).toBe('203.0.113.9');
    expect(ip({})).toBe('unknown');
  });

  it('normalizes email case and whitespace', () => {
    expect(normalizeEmail('  User@Example.Test ')).toBe('user@example.test');
  });

  it('builds buckets from non-secret identifiers only', () => {
    expect(loginBucket('203.0.113.8', ' User@Example.Test ')).toBe(
      'login:203.0.113.8:user@example.test',
    );
    expect(signupBucket('203.0.113.8')).toBe('signup:203.0.113.8');
  });
});

/* ============================== login — local ============================ */

describe('login rate limiting — local store', () => {
  it('allows attempts below the threshold', async () => {
    const { POST } = await loadLocal<Handler>(LOGIN);
    for (let i = 0; i < LOGIN_LIMIT - 1; i++) {
      // No such user, so the allowed path is a 401 — never a 429.
      expect((await POST(loginReq('203.0.113.5', 'user@example.test'))).status).toBe(401);
    }
  });

  it('rejects the attempt past the threshold with 429 and Retry-After', async () => {
    const { POST } = await loadLocal<Handler>(LOGIN);
    for (let i = 0; i < LOGIN_LIMIT; i++) {
      await POST(loginReq('203.0.113.6', 'user@example.test'));
    }

    const res = await POST(loginReq('203.0.113.6', 'user@example.test'));
    expect(res.status).toBe(429);
    const retry = Number(res.headers.get('retry-after'));
    expect(Number.isInteger(retry)).toBe(true);
    expect(retry).toBeGreaterThan(0);
    expect(retry).toBeLessThanOrEqual(LOGIN_RULE.windowMs / 1000);
    expect((await res.json()).error).toBeTypeOf('string');
  });

  it('treats case and whitespace variants of an email as one bucket', async () => {
    const { POST } = await loadLocal<Handler>(LOGIN);
    const forms = ['User@Example.test', 'user@example.test', '  USER@EXAMPLE.TEST  '];
    for (let i = 0; i < LOGIN_LIMIT; i++) {
      expect((await POST(loginReq('203.0.113.7', forms[i % forms.length]))).status).toBe(401);
    }
    expect((await POST(loginReq('203.0.113.7', 'user@example.test'))).status).toBe(429);
  });

  it('treats equivalent IP spellings as one bucket', async () => {
    const { POST } = await loadLocal<Handler>(LOGIN);
    const forms = ['203.0.113.8', '203.0.113.8, 70.41.3.18', ' 203.0.113.8 '];
    for (let i = 0; i < LOGIN_LIMIT; i++) {
      expect((await POST(loginReq(forms[i % forms.length], 'user@example.test'))).status).toBe(401);
    }
    expect((await POST(loginReq('203.0.113.8', 'user@example.test'))).status).toBe(429);
  });

  it('does not share a bucket across different IPs or different emails', async () => {
    const { POST } = await loadLocal<Handler>(LOGIN);
    for (let i = 0; i < LOGIN_LIMIT; i++) {
      await POST(loginReq('198.51.100.1', 'first@example.test'));
    }
    expect((await POST(loginReq('198.51.100.1', 'first@example.test'))).status).toBe(429);

    // Same email, different IP → its own bucket, still allowed.
    expect((await POST(loginReq('198.51.100.2', 'first@example.test'))).status).toBe(401);
    // Same IP, different email → its own bucket, still allowed.
    expect((await POST(loginReq('198.51.100.1', 'second@example.test'))).status).toBe(401);
  });

  it('returns an identical 429 whether or not the account exists', async () => {
    const { POST } = await loadLocal<Handler>(LOGIN);
    const db = await import('@/lib/server/db');
    await db.insertUser({
      id: 'u-known',
      email: 'known@example.test',
      passwordHash: 'salt:hash',
      storeName: 'Known',
      createdAt: '2026-01-01T00:00:00.000Z',
      subscriptionStatus: 'none',
    });

    for (let i = 0; i < LOGIN_LIMIT; i++) await POST(loginReq('203.0.113.50', 'known@example.test'));
    const known = await POST(loginReq('203.0.113.50', 'known@example.test'));

    for (let i = 0; i < LOGIN_LIMIT; i++) await POST(loginReq('203.0.113.51', 'nobody@example.test'));
    const unknown = await POST(loginReq('203.0.113.51', 'nobody@example.test'));

    expect(known.status).toBe(429);
    expect(unknown.status).toBe(429);
    // The limiter must not become an account oracle.
    expect(await known.json()).toEqual(await unknown.json());
  });
});

/* ============================= signup — local =========================== */

describe('signup rate limiting — local store', () => {
  it('allows signups below the threshold', async () => {
    const { POST } = await loadLocal<Handler>(SIGNUP);
    for (let i = 0; i < 5; i++) {
      expect((await POST(signupReq('192.0.2.10', `user${i}@example.test`))).status).toBe(201);
    }
  });

  it('rejects signups past the threshold with 429 and Retry-After', async () => {
    const { POST } = await loadLocal<Handler>(SIGNUP);
    // Malformed bodies still count — the IP limiter runs before parsing, which
    // also keeps this test fast (no password hashing on the rejected attempts).
    for (let i = 0; i < SIGNUP_LIMIT; i++) {
      expect((await POST(signupReq('192.0.2.11', `spam${i}@example.test`, false))).status).toBe(400);
    }

    const res = await POST(signupReq('192.0.2.11', 'spam-x@example.test', false));
    expect(res.status).toBe(429);
    expect(Number(res.headers.get('retry-after'))).toBeGreaterThan(0);
  });

  it('does not share a bucket across different IPs', async () => {
    const { POST } = await loadLocal<Handler>(SIGNUP);
    for (let i = 0; i < SIGNUP_LIMIT; i++) {
      await POST(signupReq('192.0.2.20', `spam${i}@example.test`, false));
    }
    expect((await POST(signupReq('192.0.2.20', 'spam-x@example.test', false))).status).toBe(429);

    // A different client is unaffected and can still sign up.
    expect((await POST(signupReq('192.0.2.21', 'fresh@example.test'))).status).toBe(201);
  });
});

/* ============================== remote path ============================= */

describe('rate limiting — Supabase (production) backend', () => {
  it('calls the atomic RPC with a non-secret bucket key and allows below the limit', async () => {
    const { mod, calls } = await loadRemote<Handler>(LOGIN, rpcReturns(3));
    const res = await mod.POST(loginReq('203.0.113.30', 'user@example.test'));

    // Allowed through to the (empty) user lookup, which 401s.
    expect(res.status).toBe(401);

    const rpc = calls.find((c) => c.url.includes('/rpc/bump_rate_limit'))!;
    expect(rpc.url).toBe(`${TEST_SUPABASE_URL}/rest/v1/rpc/bump_rate_limit`);
    expect(JSON.parse(String(rpc.init.body))).toMatchObject({
      p_key: 'login:203.0.113.30:user@example.test',
    });
    // The password is never part of a rate-limit key or body.
    expect(String(rpc.init.body)).not.toContain('irrelevant-password');
  });

  it('denies with 429 and Retry-After when the atomic counter is over the limit', async () => {
    const { mod } = await loadRemote<Handler>(LOGIN, rpcReturns(LOGIN_LIMIT + 1));
    const res = await mod.POST(loginReq('203.0.113.31', 'user@example.test'));

    expect(res.status).toBe(429);
    expect(Number(res.headers.get('retry-after'))).toBeGreaterThan(0);
  });

  it('takes every decision from the shared counter, so concurrent requests cannot slip through', async () => {
    // The mocked store increments a single running count — the role Postgres
    // plays via INSERT ... ON CONFLICT DO UPDATE. Because the client keeps no
    // local tally, the outcome depends only on the counts handed back.
    let serverCount = 0;
    const { mod } = await loadRemote<Handler>(LOGIN, (url) =>
      url.includes('/rpc/bump_rate_limit') ? { body: ++serverCount } : { body: [] },
    );

    const results = await Promise.all(
      Array.from({ length: LOGIN_LIMIT + 2 }, () =>
        mod.POST(loginReq('203.0.113.32', 'user@example.test')),
      ),
    );
    const statuses = results.map((r) => r.status);

    // Exactly the requests past the limit are denied; the rest reach the lookup.
    expect(statuses.filter((s) => s === 429)).toHaveLength(2);
    expect(statuses.filter((s) => s === 401)).toHaveLength(LOGIN_LIMIT);
  });
});

/* =========================== window retention =========================== */

describe('rate-limit window retention', () => {
  it('prunes closed windows and leaves the counting one untouched (local store)', async () => {
    const db = await loadLocal<typeof import('@/lib/server/db')>('@/lib/server/db');
    const now = Date.now();
    const longAgo = new Date(now - 48 * 60 * 60_000);
    const current = new Date(now - 60_000);

    await db.bumpRateLimit('login:203.0.113.1:a@example.test', longAgo);
    await db.bumpRateLimit('login:203.0.113.1:a@example.test', longAgo);
    await db.bumpRateLimit('login:203.0.113.2:b@example.test', current);

    expect(await db.pruneRateLimits(new Date(now - 24 * 60 * 60_000))).toBe(1);

    // The live window kept its count; the pruned one starts over from zero.
    expect(await db.bumpRateLimit('login:203.0.113.2:b@example.test', current)).toBe(2);
    expect(await db.bumpRateLimit('login:203.0.113.1:a@example.test', longAgo)).toBe(1);
  });

  it('issues exactly one bounded DELETE against the remote store', async () => {
    const { mod, calls } = await loadRemote<typeof import('@/lib/server/db')>(
      '@/lib/server/db',
      () => ({ body: [], headers: { 'content-range': '*/7' } }),
    );

    // The count comes back from Content-Range, not a returned row set.
    expect(await mod.pruneRateLimits(new Date('2026-01-01T00:00:00.000Z'))).toBe(7);

    const deletes = calls.filter((c) => c.url.includes('/rest/v1/rate_limits'));
    expect(deletes).toHaveLength(1);
    expect(deletes[0].init.method).toBe('DELETE');
    // Bounded by the cutoff — an unfiltered DELETE would wipe live windows too.
    expect(decodeURIComponent(deletes[0].url)).toContain(
      'window_start=lt.2026-01-01T00:00:00.000Z',
    );
  });
});

/* ============================ storage failure =========================== */

describe('rate limiting — storage failure', () => {
  // A 500 from the store stands in for Supabase being unreachable.
  const rpcDown = (url: string) =>
    url.includes('/rpc/bump_rate_limit')
      ? { status: 500, body: 'pg exploded: internal-detail-should-not-leak' }
      : { body: [] };

  it('login fails closed with a generic 503 and leaks no storage detail', async () => {
    const { mod, calls } = await loadRemote<Handler>(LOGIN, rpcDown);
    const res = await mod.POST(loginReq('203.0.113.40', 'user@example.test'));

    expect(res.status).toBe(503);
    const body = await res.json();
    expect(body.error).toBe('Service temporarily unavailable. Please try again shortly.');
    expect(JSON.stringify(body)).not.toContain('internal-detail-should-not-leak');
    expect(JSON.stringify(body)).not.toContain('pg exploded');
    // The failure happened before any account lookup: no users request went out.
    expect(calls.filter((c) => c.url.includes('/rest/v1/users'))).toHaveLength(0);
  });

  it('returns the identical failure for an existing and an unknown account', async () => {
    const { mod } = await loadRemote<Handler>(LOGIN, rpcDown);
    const existing = await mod.POST(loginReq('203.0.113.41', 'known@example.test'));
    const unknown = await mod.POST(loginReq('203.0.113.41', 'nobody@example.test'));

    expect(existing.status).toBe(unknown.status);
    expect(await existing.json()).toEqual(await unknown.json());
  });

  it('signup fails closed with the same generic response', async () => {
    const { mod } = await loadRemote<Handler>(SIGNUP, rpcDown);
    const res = await mod.POST(signupReq('203.0.113.42', 'new@example.test'));

    expect(res.status).toBe(503);
    expect((await res.json()).error).toBe('Service temporarily unavailable. Please try again shortly.');
  });
});
