/**
 * Auth: password hashing (scrypt) and stateless signed session cookies (HMAC).
 * Zero external dependencies — all via node:crypto.
 */

import {
  createHmac,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from 'node:crypto';
import { cookies } from 'next/headers';
import { env } from './env';
import { findUserById } from './db';
import type { User } from './types';

const COOKIE = 'revsentry_session';
const MAX_AGE = 60 * 60 * 24 * 30; // 30 days

/* ----------------------------- passwords ----------------------------- */

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 64);
  return `${salt.toString('hex')}:${hash.toString('hex')}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [saltHex, hashHex] = stored.split(':');
  if (!saltHex || !hashHex) return false;
  const hash = scryptSync(password, Buffer.from(saltHex, 'hex'), 64);
  const expected = Buffer.from(hashHex, 'hex');
  return hash.length === expected.length && timingSafeEqual(hash, expected);
}

/* --------------------------- session tokens --------------------------- */

function b64url(input: Buffer | string): string {
  return Buffer.from(input).toString('base64url');
}

function sign(payload: string): string {
  return createHmac('sha256', env.sessionSecret).update(payload).digest('base64url');
}

export function createSessionToken(userId: string): string {
  const body = b64url(
    JSON.stringify({ uid: userId, iat: Date.now(), exp: Date.now() + MAX_AGE * 1000 }),
  );
  return `${body}.${sign(body)}`;
}

export function verifySessionToken(token: string): string | null {
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const expected = sign(body);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (typeof data.exp !== 'number' || data.exp < Date.now()) return null;
    return typeof data.uid === 'string' ? data.uid : null;
  } catch {
    return null;
  }
}

/* --------------------------- request helpers --------------------------- */

/**
 * Read the signed session cookie and resolve the current user (or null).
 * Async because the repository may be talking to Supabase over the network.
 */
export async function getCurrentUser(): Promise<User | null> {
  const token = cookies().get(COOKIE)?.value;
  if (!token) return null;
  const uid = verifySessionToken(token);
  if (!uid) return null;
  return (await findUserById(uid)) ?? null;
}

export const SESSION_COOKIE = COOKIE;
export const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  path: '/',
  maxAge: MAX_AGE,
};

/** Strip secrets before sending a user to the client. */
export function publicUser(u: User) {
  return {
    id: u.id,
    email: u.email,
    storeName: u.storeName,
    plan: u.plan ?? null,
    subscriptionStatus: u.subscriptionStatus,
  };
}
