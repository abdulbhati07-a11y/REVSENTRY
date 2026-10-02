/**
 * Priority 2 — authentication.
 *
 * Covers password hashing, session token signing/verification, tamper and
 * expiry rejection, the development placeholder behaviour, and the production
 * fail-closed guard on SESSION_SECRET.
 *
 * The secrets used here are obvious test placeholders defined in
 * tests/helpers/support.ts — never production values.
 */

import { createHmac } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import {
  DEV_PLACEHOLDER_SECRET,
  TEST_PADDLE_ENV,
  TEST_SESSION_SECRET,
  TEST_SUPABASE_ENV,
  cleanupTempDirs,
  resetEnv,
} from './helpers/support';

afterAll(cleanupTempDirs);

const b64url = (input: string) => Buffer.from(input).toString('base64url');
const signRaw = (body: string, secret = TEST_SESSION_SECRET) =>
  createHmac('sha256', secret).update(body).digest('base64url');

/** A fresh auth module bound to TEST_SESSION_SECRET. */
async function loadAuth() {
  resetEnv({ SESSION_SECRET: TEST_SESSION_SECRET, NODE_ENV: 'test' });
  return import('@/lib/server/auth');
}

/* ================================ passwords =============================== */

describe('auth — password hashing', () => {
  it('stores a salt:hash pair with the documented sizes', async () => {
    const { hashPassword } = await loadAuth();
    const stored = hashPassword('correct horse battery staple');
    const [salt, hash] = stored.split(':');
    expect(stored.split(':')).toHaveLength(2);
    expect(salt).toMatch(/^[0-9a-f]{32}$/); // 16-byte salt, hex
    expect(hash).toMatch(/^[0-9a-f]{128}$/); // 64-byte scrypt output, hex
  });

  it('salts each hash so identical passwords never collide', async () => {
    const { hashPassword } = await loadAuth();
    expect(hashPassword('same-password')).not.toBe(hashPassword('same-password'));
  });

  it('accepts the correct password', async () => {
    const { hashPassword, verifyPassword } = await loadAuth();
    const stored = hashPassword('s3cret-passphrase');
    expect(verifyPassword('s3cret-passphrase', stored)).toBe(true);
  });

  it('rejects an incorrect password', async () => {
    const { hashPassword, verifyPassword } = await loadAuth();
    const stored = hashPassword('s3cret-passphrase');
    expect(verifyPassword('s3cret-passphras', stored)).toBe(false);
    expect(verifyPassword('S3cret-passphrase', stored)).toBe(false);
    expect(verifyPassword('', stored)).toBe(false);
  });

  it('rejects malformed stored hashes instead of throwing', async () => {
    const { verifyPassword } = await loadAuth();
    expect(verifyPassword('x', 'no-separator')).toBe(false);
    expect(verifyPassword('x', '')).toBe(false);
    expect(verifyPassword('x', ':')).toBe(false);
    expect(verifyPassword('x', 'zz:zz')).toBe(false);
  });
});

/* =============================== session tokens =========================== */

describe('auth — session tokens', () => {
  it('round-trips the user id through sign and verify', async () => {
    const { createSessionToken, verifySessionToken } = await loadAuth();
    const token = createSessionToken('user-123');
    expect(token).toContain('.');
    expect(verifySessionToken(token)).toBe('user-123');
  });

  it('rejects a payload that was altered without re-signing', async () => {
    const { verifySessionToken } = await loadAuth();
    const original = b64url(
      JSON.stringify({ uid: 'user-123', iat: Date.now(), exp: Date.now() + 60_000 }),
    );

    const forged = b64url(
      JSON.stringify({ uid: 'someone-else', iat: Date.now(), exp: Date.now() + 60_000 }),
    );
    // Same signature, different body — the classic privilege-escalation attempt.
    expect(verifySessionToken(`${forged}.${signRaw(original)}`)).toBeNull();
  });

  it('rejects a token signed with a different secret', async () => {
    const { verifySessionToken } = await loadAuth();
    const body = b64url(JSON.stringify({ uid: 'user-123', exp: Date.now() + 60_000 }));
    expect(verifySessionToken(`${body}.${signRaw(body, 'a-different-secret')}`)).toBeNull();
  });

  it('rejects a tampered signature', async () => {
    const { createSessionToken, verifySessionToken } = await loadAuth();
    const token = createSessionToken('user-123');
    const tampered = `${token.slice(0, -1)}${token.endsWith('A') ? 'B' : 'A'}`;
    expect(verifySessionToken(tampered)).toBeNull();
  });

  it('rejects malformed tokens', async () => {
    const { verifySessionToken } = await loadAuth();
    expect(verifySessionToken('no-separator')).toBeNull();
    expect(verifySessionToken('')).toBeNull();
    expect(verifySessionToken('.')).toBeNull();
    expect(verifySessionToken('body.')).toBeNull();
  });

  it('rejects an expired token', async () => {
    const { verifySessionToken } = await loadAuth();
    const body = b64url(JSON.stringify({ uid: 'user-123', exp: Date.now() - 1_000 }));
    expect(verifySessionToken(`${body}.${signRaw(body)}`)).toBeNull();
  });

  it('accepts a token that is still within its lifetime', async () => {
    const { verifySessionToken } = await loadAuth();
    const body = b64url(JSON.stringify({ uid: 'user-123', exp: Date.now() + 60_000 }));
    expect(verifySessionToken(`${body}.${signRaw(body)}`)).toBe('user-123');
  });

  it('rejects a correctly signed token whose payload is not JSON', async () => {
    const { verifySessionToken } = await loadAuth();
    const body = b64url('not-json-at-all');
    expect(verifySessionToken(`${body}.${signRaw(body)}`)).toBeNull();
  });

  it('rejects a correctly signed token with a non-string uid', async () => {
    const { verifySessionToken } = await loadAuth();
    const body = b64url(JSON.stringify({ uid: 12345, exp: Date.now() + 60_000 }));
    expect(verifySessionToken(`${body}.${signRaw(body)}`)).toBeNull();
  });

  it('rejects a payload with no expiry', async () => {
    const { verifySessionToken } = await loadAuth();
    const body = b64url(JSON.stringify({ uid: 'user-123' }));
    expect(verifySessionToken(`${body}.${signRaw(body)}`)).toBeNull();
  });
});

/* ============================== output shaping ============================ */

describe('auth — publicUser', () => {
  it('exposes only non-sensitive fields', async () => {
    const { publicUser } = await loadAuth();
    const shaped = publicUser({
      id: 'u1',
      email: 'a@example.test',
      passwordHash: 'salt:hash',
      storeName: 'Store A',
      createdAt: '2026-01-01T00:00:00.000Z',
      stripeCustomerId: 'cus_secret',
      plan: 'GROWTH',
      subscriptionStatus: 'active',
      alertEmail: 'alerts@example.test',
      alertPhone: '+15550000000',
    });

    expect(shaped).toEqual({
      id: 'u1',
      email: 'a@example.test',
      storeName: 'Store A',
      plan: 'GROWTH',
      subscriptionStatus: 'active',
    });
    expect(Object.keys(shaped)).not.toContain('passwordHash');
    expect(Object.keys(shaped)).not.toContain('stripeCustomerId');
  });
});

/* ===================== development vs production secret =================== */

describe('env — SESSION_SECRET guard', () => {
  it('falls back to the placeholder outside production', async () => {
    resetEnv({ NODE_ENV: 'test', SESSION_SECRET: undefined });
    const { env } = await import('@/lib/server/env');
    expect(env.sessionSecret).toBe(DEV_PLACEHOLDER_SECRET);
  });

  it('keeps development sessions working on the placeholder', async () => {
    resetEnv({ NODE_ENV: 'test', SESSION_SECRET: undefined });
    const { createSessionToken, verifySessionToken } = await import('@/lib/server/auth');
    const token = createSessionToken('dev-user');
    expect(verifySessionToken(token)).toBe('dev-user');
  });

  it('refuses to load in production when the secret is the dev placeholder', async () => {
    resetEnv({ NODE_ENV: 'production', SESSION_SECRET: DEV_PLACEHOLDER_SECRET });
    await expect(import('@/lib/server/env')).rejects.toThrow(/Refusing to start/);
  });

  it('refuses to load in production when the secret is missing', async () => {
    resetEnv({ NODE_ENV: 'production', SESSION_SECRET: undefined });
    await expect(import('@/lib/server/env')).rejects.toThrow(/missing or empty/);
  });

  it('refuses to load in production when the secret is empty', async () => {
    resetEnv({ NODE_ENV: 'production', SESSION_SECRET: '' });
    await expect(import('@/lib/server/env')).rejects.toThrow(/Refusing to start/);
  });

  it('loads in production with a real secret', async () => {
    // Supabase and Paddle config are supplied too: production also refuses to
    // start without durable persistence or a configured billing account, so a
    // lone session secret is not enough.
    resetEnv({
      NODE_ENV: 'production',
      SESSION_SECRET: TEST_SESSION_SECRET,
      ...TEST_SUPABASE_ENV,
      ...TEST_PADDLE_ENV,
    });
    const { env } = await import('@/lib/server/env');
    expect(env.sessionSecret).toBe(TEST_SESSION_SECRET);
  });

  it('names the offending variable without echoing any secret value', async () => {
    resetEnv({ NODE_ENV: 'production', SESSION_SECRET: DEV_PLACEHOLDER_SECRET });
    const error = await import('@/lib/server/env').catch((e: Error) => e);
    expect(error).toBeInstanceOf(Error);
    const message = (error as Error).message;
    expect(message).toContain('SESSION_SECRET');
    expect(message).toContain('gen-secret.mjs');
    // The value itself must never be echoed back into logs or responses.
    expect(message).not.toContain(DEV_PLACEHOLDER_SECRET);
    expect(message).not.toContain(TEST_SESSION_SECRET);
  });
});
