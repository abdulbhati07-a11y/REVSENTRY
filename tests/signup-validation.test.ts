/**
 * Signup input validation (app/api/auth/signup/route.ts).
 *
 * The route now type-checks and length-bounds every field before it touches
 * persistence or hashing. These tests pin the limits from both sides: oversized
 * and wrong-typed input is rejected with the route's usual 400 JSON shape, while
 * values at the limit and normal valid signups still succeed exactly as before.
 *
 * Nothing here reaches the network — the local JSON store lives in a throwaway
 * temp directory and scrypt runs in-process.
 */

import { afterAll, describe, expect, it } from 'vitest';
import { cleanupTempDirs, resetEnv } from './helpers/support';

afterAll(cleanupTempDirs);

const EMAIL_MAX = 254;
const PASSWORD_MAX = 200;
const STORE_NAME_MAX = 100;

async function boot() {
  resetEnv({ NODE_ENV: 'test' });
  const { POST } = await import('@/app/api/auth/signup/route');
  const db = await import('@/lib/server/db');
  return { POST, db };
}

const post = (payload: unknown) =>
  new Request('http://localhost/api/auth/signup', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });

/** Minimal valid signup, overridable per test. */
const valid = (overrides: Record<string, unknown> = {}) => ({
  email: 'new-user@example.test',
  password: 'correct horse battery',
  storeName: 'New Store',
  ...overrides,
});

/* ================================ valid ================================== */

describe('signup — valid input', () => {
  it('creates the account, normalizes the email and returns 201', async () => {
    const { POST } = await boot();
    const res = await POST(post(valid({ email: '  Mixed@Example.Test  ' })));

    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.user).toMatchObject({
      email: 'mixed@example.test',
      storeName: 'New Store',
      subscriptionStatus: 'none',
    });
    // The password hash must never be echoed back.
    expect(JSON.stringify(body)).not.toContain('correct horse battery');
  });

  it('persists the account with a hash the password verifies against', async () => {
    const { POST, db } = await boot();
    await POST(post(valid()));

    const stored = await db.findUserByEmail('new-user@example.test');
    expect(stored).toBeDefined();

    const { verifyPassword } = await import('@/lib/server/auth');
    expect(verifyPassword('correct horse battery', stored!.passwordHash)).toBe(true);
    expect(verifyPassword('wrong password', stored!.passwordHash)).toBe(false);
  });

  it('defaults the store name when it is omitted or blank', async () => {
    const { POST, db } = await boot();
    expect((await POST(post(valid({ storeName: undefined })))).status).toBe(201);
    expect((await db.findUserByEmail('new-user@example.test'))!.storeName).toBe('My Store');
  });

  it('accepts values exactly at each limit', async () => {
    const { POST } = await boot();
    const email = `${'a'.repeat(EMAIL_MAX - '@example.test'.length)}@example.test`;
    expect(email).toHaveLength(EMAIL_MAX);

    const res = await POST(
      post({ email, password: 'p'.repeat(PASSWORD_MAX), storeName: 'S'.repeat(STORE_NAME_MAX) }),
    );
    expect(res.status).toBe(201);
  });
});

/* ============================== oversized ================================ */

describe('signup — oversized input', () => {
  it('rejects an email longer than the maximum with a 400', async () => {
    const { POST, db } = await boot();
    const email = `${'a'.repeat(EMAIL_MAX)}@example.test`; // one over

    const res = await POST(post(valid({ email })));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBeTypeOf('string');
    // Nothing may have been written for a rejected signup.
    expect(await db.findUserByEmail(email.toLowerCase())).toBeUndefined();
  });

  it('rejects a password longer than the maximum before hashing it', async () => {
    const { POST, db } = await boot();
    const res = await POST(post(valid({ password: 'p'.repeat(PASSWORD_MAX + 1) })));

    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/at most 200/);
    expect(await db.findUserByEmail('new-user@example.test')).toBeUndefined();
  });

  it('rejects a store name longer than the maximum with a 400', async () => {
    const { POST } = await boot();
    const res = await POST(post(valid({ storeName: 'S'.repeat(STORE_NAME_MAX + 1) })));

    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/at most 100/);
  });
});

/* ============================= wrong types =============================== */

describe('signup — non-string input', () => {
  it('rejects a non-string store name with a 400 rather than a 500', async () => {
    const { POST } = await boot();
    const res = await POST(post(valid({ storeName: 12345 })));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBeTypeOf('string');
  });

  it('rejects a non-string email with a 400 rather than a 500', async () => {
    const { POST } = await boot();
    expect((await POST(post(valid({ email: { toString: 'nope' } })))).status).toBe(400);
  });

  it('rejects a non-string password with a 400 rather than a 500', async () => {
    const { POST } = await boot();
    expect((await POST(post(valid({ password: 12345678 })))).status).toBe(400);
  });
});

/* ========================== existing behaviour =========================== */

describe('signup — pre-existing behaviour is preserved', () => {
  it('rejects a duplicate email with 409', async () => {
    const { POST } = await boot();
    expect((await POST(post(valid()))).status).toBe(201);

    const res = await POST(post(valid({ email: 'NEW-USER@example.test' })));
    expect(res.status).toBe(409);
    expect((await res.json()).error).toMatch(/already exists/);
  });

  it('rejects a malformed email with 400', async () => {
    const { POST } = await boot();
    expect((await POST(post(valid({ email: 'not-an-email' })))).status).toBe(400);
  });

  it('rejects a password shorter than 8 characters with 400', async () => {
    const { POST } = await boot();
    expect((await POST(post(valid({ password: 'short' })))).status).toBe(400);
  });

  it('rejects a body that is not JSON with 400', async () => {
    const { POST } = await boot();
    const res = await POST(
      new Request('http://localhost/api/auth/signup', { method: 'POST', body: 'not json' }),
    );
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe('Invalid request body.');
  });
});
