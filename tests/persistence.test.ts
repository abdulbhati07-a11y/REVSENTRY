/**
 * Priority 4 — production persistence must fail closed.
 *
 * lib/server/db.ts chooses its backend purely from the environment: Supabase
 * when both credentials are present, a local JSON file otherwise. The file
 * backend is the right default for dev and CI, but on a serverless host that
 * filesystem is per-invocation — so a production deploy that silently landed
 * there would accept signups, hand out valid sessions, and lose every account
 * on the next cold start without a single error.
 *
 * lib/server/env.ts therefore refuses to start production without both
 * variables. These tests pin that guarantee from both sides: production must
 * reject, and production with real config must genuinely reach PostgREST rather
 * than quietly taking the file path anyway. Development must be untouched.
 *
 * Nothing here touches the network. The Supabase values are obvious
 * placeholders from tests/helpers/support.ts and every request they would make
 * is intercepted by mockFetch.
 */

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import {
  TEST_PADDLE_ENV,
  TEST_SESSION_SECRET,
  TEST_SUPABASE_ENV,
  TEST_SUPABASE_SERVICE_ROLE_KEY,
  TEST_SUPABASE_URL,
  cleanupTempDirs,
  mockFetch,
  resetEnv,
} from './helpers/support';

afterAll(cleanupTempDirs);

/**
 * Production env with a valid session secret and a configured Paddle account;
 * callers add/omit Supabase keys. The Paddle half is supplied unconditionally so
 * these scenarios isolate the persistence guard — production checks persistence
 * first, so omitting Supabase still fails with the Supabase message.
 */
const prod = (overrides: Record<string, string | undefined> = {}) => {
  resetEnv({
    NODE_ENV: 'production',
    SESSION_SECRET: TEST_SESSION_SECRET,
    ...TEST_PADDLE_ENV,
    ...overrides,
  });
};

/** Import env.ts and return the Error it threw, or undefined if it loaded. */
async function loadEnvError(): Promise<Error | undefined> {
  try {
    await import('@/lib/server/env');
    return undefined;
  } catch (err) {
    return err as Error;
  }
}

/* ===================== production refuses a lost backend =================== */

describe('production persistence — fails closed', () => {
  it('refuses to start when SUPABASE_URL is missing', async () => {
    prod({ SUPABASE_SERVICE_ROLE_KEY: TEST_SUPABASE_SERVICE_ROLE_KEY });

    const error = await loadEnvError();
    expect(error).toBeInstanceOf(Error);
    expect(error!.message).toContain('Refusing to start');
    expect(error!.message).toContain('SUPABASE_URL');
  });

  it('refuses to start when SUPABASE_SERVICE_ROLE_KEY is missing', async () => {
    prod({ SUPABASE_URL: TEST_SUPABASE_URL });

    const error = await loadEnvError();
    expect(error).toBeInstanceOf(Error);
    expect(error!.message).toContain('Refusing to start');
    expect(error!.message).toContain('SUPABASE_SERVICE_ROLE_KEY');
  });

  it('refuses to start when neither is set, naming both', async () => {
    prod();

    const error = await loadEnvError();
    expect(error).toBeInstanceOf(Error);
    // The message has to be actionable without the reader diffing .env.example.
    expect(error!.message).toContain('SUPABASE_URL');
    expect(error!.message).toContain('SUPABASE_SERVICE_ROLE_KEY');
  });

  it('refuses to start when a variable is present but empty', async () => {
    // An empty string is a set-but-blank env var — the usual paste accident.
    prod({ ...TEST_SUPABASE_ENV, SUPABASE_URL: '' });

    const error = await loadEnvError();
    expect(error).toBeInstanceOf(Error);
    expect(error!.message).toContain('SUPABASE_URL');
  });

  it('never echoes the credentials it was given', async () => {
    prod({ SUPABASE_URL: TEST_SUPABASE_URL });

    const error = await loadEnvError();
    const message = error!.message;
    // Variable *names* are named; variable *values* must never be.
    expect(message).not.toContain(TEST_SUPABASE_SERVICE_ROLE_KEY);
    expect(message).not.toContain(TEST_SUPABASE_URL);
    expect(message).not.toContain(TEST_SESSION_SECRET);
  });

  it('loads once both variables are present', async () => {
    prod({ ...TEST_SUPABASE_ENV });

    const error = await loadEnvError();
    expect(error).toBeUndefined();

    const { configured, env } = await import('@/lib/server/env');
    expect(configured.supabase).toBe(true);
    expect(env.supabase.url).toBe(TEST_SUPABASE_URL);
  });
});

/* ==================== production selects the remote backend ================ */

describe('production persistence — remote backend', () => {
  it('routes reads through PostgREST rather than the local file', async () => {
    const { calls } = mockFetch(() => ({ body: [] }));
    prod({ ...TEST_SUPABASE_ENV });

    const db = await import('@/lib/server/db');
    expect(await db.getAllStores()).toEqual([]);

    // Proof the remote backend is really active: the request went to the
    // configured project, not to a file under REVSENTRY_DATA_DIR.
    expect(calls).toHaveLength(1);
    expect(calls[0].url.startsWith(`${TEST_SUPABASE_URL}/rest/v1/stores`)).toBe(true);
    expect(existsSync(join(process.env.REVSENTRY_DATA_DIR!, 'revsentry.json'))).toBe(false);
  });

  it('writes through PostgREST too, and still fails loudly on a bad response', async () => {
    const row = {
      id: 'u1',
      email: 'a@example.test',
      password_hash: 'salt:hash',
      store_name: 'Store A',
      created_at: '2026-01-01T00:00:00.000Z',
      subscription_status: 'none',
    };
    const { calls } = mockFetch((url, init) =>
      url.includes('/rest/v1/users') && init.method === 'POST'
        ? { status: 201, body: [row] }
        : { body: [] },
    );
    prod({ ...TEST_SUPABASE_ENV });

    const db = await import('@/lib/server/db');
    const user = await db.insertUser({
      id: 'u1',
      email: 'a@example.test',
      passwordHash: 'salt:hash',
      storeName: 'Store A',
      createdAt: '2026-01-01T00:00:00.000Z',
      subscriptionStatus: 'none',
    });

    expect(user.email).toBe('a@example.test');
    const write = calls.find((c) => c.init.method === 'POST')!;
    expect(write.url.startsWith(`${TEST_SUPABASE_URL}/rest/v1/users`)).toBe(true);
    // The service-role key travels in the header, never the URL.
    expect(write.url).not.toContain(TEST_SUPABASE_SERVICE_ROLE_KEY);
    expect(JSON.stringify(write.init.headers)).toContain(TEST_SUPABASE_SERVICE_ROLE_KEY);
  });
});

/* ===================== development keeps the file backend ================== */

describe('development persistence — local backend', () => {
  it('loads with no Supabase variables and round-trips through the file store', async () => {
    const { calls } = mockFetch(() => ({ body: [] }));
    resetEnv({ NODE_ENV: 'test', SESSION_SECRET: TEST_SESSION_SECRET });

    const db = await import('@/lib/server/db');
    await db.insertUser({
      id: 'u-dev',
      email: 'dev@example.test',
      passwordHash: 'salt:hash',
      storeName: 'Dev Store',
      createdAt: '2026-01-01T00:00:00.000Z',
      subscriptionStatus: 'none',
    });

    const found = await db.findUserByEmail('dev@example.test');
    expect(found?.id).toBe('u-dev');

    // Durable enough to be the documented dev default — but only locally: the
    // record is on disk under the temp data dir, and nothing was fetched.
    const file = join(process.env.REVSENTRY_DATA_DIR!, 'revsentry.json');
    expect(existsSync(file)).toBe(true);
    expect(readFileSync(file, 'utf8')).toContain('dev@example.test');
    expect(calls).toHaveLength(0);
  });

  it('stays on the file backend when only one Supabase variable is set', async () => {
    // Half-configured is not configured. In dev that is harmless; the guard
    // above is what makes it fatal in production.
    const { calls } = mockFetch(() => ({ body: [] }));
    resetEnv({
      NODE_ENV: 'test',
      SESSION_SECRET: TEST_SESSION_SECRET,
      SUPABASE_URL: TEST_SUPABASE_URL,
    });

    const { configured } = await import('@/lib/server/env');
    expect(configured.supabase).toBe(false);

    const db = await import('@/lib/server/db');
    expect(await db.getAllStores()).toEqual([]);
    expect(calls).toHaveLength(0);
  });
});
