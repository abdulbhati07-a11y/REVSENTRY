/**
 * Serverless-safe rate limiting for the public auth endpoints.
 *
 * The counter lives in the durable store — Supabase/Postgres in production, the
 * local JSON file in dev/CI (see `bumpRateLimit`) — never in a process-local
 * Map, so a limit holds across every function instance a request might land on.
 * In production the increment is a single atomic SQL statement
 * (schema.sql → bump_rate_limit), so concurrent requests cannot both read a
 * below-limit count and proceed together.
 *
 * Buckets are keyed only by non-secret identifiers: the normalized client IP
 * and, for login, the normalized email. A password is never a key and is never
 * stored in a rate-limit record.
 */

import { NextResponse } from 'next/server';
import { bumpRateLimit } from './db';

export interface RateLimitRule {
  /** Window length in milliseconds. */
  windowMs: number;
  /** Attempts allowed per window, per bucket. */
  limit: number;
}

/**
 * Login: 10 attempts per (IP, email) per 15 minutes. Keyed on both dimensions so
 * one noisy client hammering a single account is contained without limiting a
 * different account, or a different client, that happens to share just one of
 * the two.
 */
export const LOGIN_RULE: RateLimitRule = { windowMs: 15 * 60_000, limit: 10 };

/**
 * Signup: 20 attempts per IP per hour. Kept loose on purpose — signups from a
 * shared office/school/NAT egress address must not be blocked — while still
 * stopping automated spam.
 */
export const SIGNUP_RULE: RateLimitRule = { windowMs: 60 * 60_000, limit: 20 };

/**
 * How long a closed window is kept before the daily sweep deletes it.
 *
 * Comfortably longer than either window above, which is the point: a window that
 * is still counting is always far newer than this cutoff, so pruning can never
 * reset a live counter and hand a caller a fresh allowance.
 */
export const RATE_LIMIT_RETENTION_MS = 24 * 60 * 60_000;

/** Normalize an email the same way the auth routes do, for a stable bucket. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Login bucket: client IP + normalized email. */
export function loginBucket(ip: string, email: string): string {
  return `login:${ip}:${normalizeEmail(email)}`;
}

/** Signup bucket: client IP only. */
export function signupBucket(ip: string): string {
  return `signup:${ip}`;
}

/**
 * The client IP as the platform sees it. On Vercel `x-forwarded-for` is set at
 * the edge with the real client address first; `x-real-ip` is the fallback. Both
 * are trimmed and lower-cased so one client always maps to one bucket.
 */
export function clientIp(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for');
  const first = forwarded?.split(',')[0]?.trim().toLowerCase();
  return first || req.headers.get('x-real-ip')?.trim().toLowerCase() || 'unknown';
}

/** Start of the fixed window containing `now`. */
function windowStart(now: number, windowMs: number): number {
  return Math.floor(now / windowMs) * windowMs;
}

/**
 * Count one attempt against `bucket`. Returns null when the attempt is allowed,
 * or the response to return when it is not. Never throws: an unexpected storage
 * error fails closed with a generic 503, so the limiter can neither be bypassed
 * by breaking its store nor leak a database error to the caller.
 */
export async function enforceRateLimit(
  bucket: string,
  rule: RateLimitRule,
  now = Date.now(),
): Promise<NextResponse | null> {
  const start = windowStart(now, rule.windowMs);
  let count: number;
  try {
    count = await bumpRateLimit(bucket, new Date(start));
  } catch {
    return unavailable();
  }
  if (count <= rule.limit) return null;

  const retryAfter = Math.max(1, Math.ceil((start + rule.windowMs - now) / 1000));
  return tooMany(retryAfter);
}

/**
 * Generic 429. The message and headers are identical for every caller and every
 * bucket, so the response reveals nothing about whether an account exists.
 */
function tooMany(retryAfter: number): NextResponse {
  return NextResponse.json(
    { error: 'Too many attempts. Please try again later.' },
    { status: 429, headers: { 'Retry-After': String(retryAfter) } },
  );
}

/** Generic failure response — no storage detail is surfaced to the client. */
function unavailable(): NextResponse {
  return NextResponse.json(
    { error: 'Service temporarily unavailable. Please try again shortly.' },
    { status: 503, headers: { 'Retry-After': '30' } },
  );
}
