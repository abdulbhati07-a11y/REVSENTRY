import { NextResponse } from 'next/server';
import {
  createSessionToken,
  hashPassword,
  publicUser,
  SESSION_COOKIE,
  SESSION_COOKIE_OPTIONS,
} from '@/lib/server/auth';
import { findUserByEmail, insertUser, newId } from '@/lib/server/db';
import { SIGNUP_RULE, clientIp, enforceRateLimit, signupBucket } from '@/lib/server/rateLimit';
import type { User } from '@/lib/server/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Practical maximums. These are generous enough for any real account yet bound
 * the work an unauthenticated caller can force: an oversized email/store name
 * would otherwise be persisted verbatim, and an unbounded password would be fed
 * to scrypt before anyone checks it.
 */
const EMAIL_MAX = 254; // RFC 5321 upper bound on a deliverable address
const PASSWORD_MAX = 200; // scrypt has no limit of its own
const STORE_NAME_MAX = 100;

export async function POST(req: Request) {
  // IP limiter first, and before the body is parsed: it needs no payload, and
  // spam should be counted even when the request is malformed.
  const limited = await enforceRateLimit(signupBucket(clientIp(req)), SIGNUP_RULE);
  if (limited) return limited;

  let body: { email?: unknown; password?: unknown; storeName?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  // Type-check before touching the values: a non-string would otherwise throw in
  // .trim()/.length below and surface as a 500 instead of a clean 400.
  if (typeof body.email !== 'string') {
    return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
  }
  if (typeof body.password !== 'string') {
    return NextResponse.json({ error: 'Password must be at least 8 characters.' }, { status: 400 });
  }
  if (body.storeName !== undefined && body.storeName !== null && typeof body.storeName !== 'string') {
    return NextResponse.json({ error: 'Enter a valid store name.' }, { status: 400 });
  }

  const email = body.email.trim().toLowerCase();
  const password = body.password;
  const storeName = (body.storeName ?? '').trim() || 'My Store';

  if (email.length > EMAIL_MAX || !EMAIL_RE.test(email)) {
    return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
  }
  if (password.length < 8) {
    return NextResponse.json({ error: 'Password must be at least 8 characters.' }, { status: 400 });
  }
  if (password.length > PASSWORD_MAX) {
    return NextResponse.json(
      { error: `Password must be at most ${PASSWORD_MAX} characters.` },
      { status: 400 },
    );
  }
  if (storeName.length > STORE_NAME_MAX) {
    return NextResponse.json(
      { error: `Store name must be at most ${STORE_NAME_MAX} characters.` },
      { status: 400 },
    );
  }
  if (await findUserByEmail(email)) {
    return NextResponse.json({ error: 'An account with that email already exists.' }, { status: 409 });
  }

  const user: User = {
    id: newId(),
    email,
    passwordHash: hashPassword(password),
    storeName,
    createdAt: new Date().toISOString(),
    subscriptionStatus: 'none',
  };
  await insertUser(user);

  const res = NextResponse.json({ user: publicUser(user) }, { status: 201 });
  res.cookies.set(SESSION_COOKIE, createSessionToken(user.id), SESSION_COOKIE_OPTIONS);
  return res;
}
