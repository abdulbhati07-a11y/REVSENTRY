import { NextResponse } from 'next/server';
import {
  createSessionToken,
  hashPassword,
  publicUser,
  SESSION_COOKIE,
  SESSION_COOKIE_OPTIONS,
} from '@/lib/server/auth';
import { findUserByEmail, insertUser, newId } from '@/lib/server/db';
import type { User } from '@/lib/server/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: Request) {
  let body: { email?: string; password?: string; storeName?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  const email = (body.email ?? '').trim().toLowerCase();
  const password = body.password ?? '';
  const storeName = (body.storeName ?? '').trim() || 'My Store';

  if (!EMAIL_RE.test(email)) {
    return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
  }
  if (password.length < 8) {
    return NextResponse.json({ error: 'Password must be at least 8 characters.' }, { status: 400 });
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
