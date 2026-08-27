import { NextResponse } from 'next/server';
import { configured } from '@/lib/server/env';
import { getCurrentUser } from '@/lib/server/auth';
import { createPortalSession } from '@/lib/server/stripe';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST() {
  if (!configured.stripe) {
    return NextResponse.json({ error: 'Billing is not configured.' }, { status: 501 });
  }
  const user = await getCurrentUser();
  if (!user?.stripeCustomerId) {
    return NextResponse.json({ error: 'No billing account found.' }, { status: 400 });
  }
  try {
    const url = await createPortalSession(user.stripeCustomerId);
    return NextResponse.json({ url });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Portal failed.' },
      { status: 502 },
    );
  }
}
