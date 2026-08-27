import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/server/auth';
import { findStoresByUser, updateStore, updateUser } from '@/lib/server/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Shape the account settings surface consumes. */
function serialize(userId: string) {
  const user = getCurrentUser();
  if (!user || user.id !== userId) return null;
  const store = findStoresByUser(user.id)[0];
  return {
    email: user.email,
    storeName: user.storeName,
    plan: user.plan ?? null,
    subscriptionStatus: user.subscriptionStatus,
    hasBilling: Boolean(user.stripeCustomerId),
    alertEmail: user.alertEmail ?? '',
    alertPhone: user.alertPhone ?? '',
    store: store
      ? { shopDomain: store.shopDomain, connected: Boolean(store.accessToken), dropThresholdPct: store.dropThresholdPct }
      : null,
  };
}

export async function GET() {
  const user = getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });
  return NextResponse.json(serialize(user.id));
}

export async function PATCH(req: Request) {
  const user = getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });

  let body: { alertEmail?: string; alertPhone?: string; dropThresholdPct?: number };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  const patch: { alertEmail?: string; alertPhone?: string } = {};

  if (body.alertEmail !== undefined) {
    const e = body.alertEmail.trim();
    if (e && !EMAIL_RE.test(e)) {
      return NextResponse.json({ error: 'Enter a valid alert email.' }, { status: 400 });
    }
    patch.alertEmail = e;
  }
  if (body.alertPhone !== undefined) {
    const p = body.alertPhone.trim();
    if (p && !/^\+?[0-9 ()-]{7,20}$/.test(p)) {
      return NextResponse.json({ error: 'Enter a valid phone number.' }, { status: 400 });
    }
    patch.alertPhone = p;
  }
  if (Object.keys(patch).length) updateUser(user.id, patch);

  if (body.dropThresholdPct !== undefined) {
    const n = Math.round(body.dropThresholdPct);
    if (!Number.isFinite(n) || n < 1 || n > 90) {
      return NextResponse.json({ error: 'Threshold must be between 1 and 90%.' }, { status: 400 });
    }
    const store = findStoresByUser(user.id)[0];
    if (store) updateStore(store.id, { dropThresholdPct: n });
  }

  return NextResponse.json(serialize(user.id));
}
