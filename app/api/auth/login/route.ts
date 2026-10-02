import { NextResponse } from 'next/server';
import {
  createSessionToken,
  publicUser,
  SESSION_COOKIE,
  SESSION_COOKIE_OPTIONS,
  verifyPassword,
} from '@/lib/server/auth';
import { findUserByEmail } from '@/lib/server/db';
import { LOGIN_RULE, clientIp, enforceRateLimit, loginBucket } from '@/lib/server/rateLimit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  let body: { email?: string; password?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  const email = (body.email ?? '').trim().toLowerCase();
  const password = body.password ?? '';

  // Count the attempt before any user lookup, so an over-limit response is the
  // same whether or not the account exists — the limiter can never be read as an
  // account oracle. Keyed on client IP + normalized email; never the password.
  const limited = await enforceRateLimit(loginBucket(clientIp(req), email), LOGIN_RULE);
  if (limited) return limited;

  const user = await findUserByEmail(email);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    return NextResponse.json({ error: 'Incorrect email or password.' }, { status: 401 });
  }

  const res = NextResponse.json({ user: publicUser(user) });
  res.cookies.set(SESSION_COOKIE, createSessionToken(user.id), SESSION_COOKIE_OPTIONS);
  return res;
}
