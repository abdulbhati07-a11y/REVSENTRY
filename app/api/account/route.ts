import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/server/auth';
import { findStoresByUser, findUserById, updateStore, updateUser } from '@/lib/server/db';
import type { User } from '@/lib/server/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Shape the account settings surface consumes. Takes the already-resolved user
 * so a PATCH does not pay for a second session lookup.
 */
async function serialize(user: User) {
  const store = (await findStoresByUser(user.id))[0];
  /**
   * Which billing system holds this account's subscription. The two customer
   * ids are issued by different companies and only one of them can open a
   * management page, so the client needs the provider itself rather than a bare
   * yes/no — otherwise it has to guess the endpoint from the answer.
   *
   * Paddle is checked first because it is the system this product bills
   * through; an account carrying both ids is a Paddle customer with a
   * historical Stripe row, not the other way round.
   */
  const billingProvider: 'paddle' | 'stripe' | null = user.paddleCustomerId
    ? 'paddle'
    : user.stripeCustomerId
      ? 'stripe'
      : null;

  return {
    email: user.email,
    storeName: user.storeName,
    plan: user.plan ?? null,
    subscriptionStatus: user.subscriptionStatus,
    billingProvider,
    hasBilling: billingProvider !== null,
    alertEmail: user.alertEmail ?? '',
    alertPhone: user.alertPhone ?? '',
    store: store
      ? { shopDomain: store.shopDomain, connected: Boolean(store.accessToken), dropThresholdPct: store.dropThresholdPct }
      : null,
  };
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });
  return NextResponse.json(await serialize(user));
}

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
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
  if (Object.keys(patch).length) await updateUser(user.id, patch);

  if (body.dropThresholdPct !== undefined) {
    const n = Math.round(body.dropThresholdPct);
    if (!Number.isFinite(n) || n < 1 || n > 90) {
      return NextResponse.json({ error: 'Threshold must be between 1 and 90%.' }, { status: 400 });
    }
    const store = (await findStoresByUser(user.id))[0];
    if (store) await updateStore(store.id, { dropThresholdPct: n });
  }

  // Re-read so the response reflects the patch we just wrote.
  const fresh = (await findUserById(user.id)) ?? user;
  return NextResponse.json(await serialize(fresh));
}
