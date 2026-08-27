import { NextResponse } from 'next/server';
import { configured } from '@/lib/server/env';
import { handleStripeEvent, verifyStripeSignature } from '@/lib/server/stripe';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  if (!configured.stripe) {
    return NextResponse.json({ error: 'Billing not configured.' }, { status: 501 });
  }

  const raw = await req.text();
  const sig = req.headers.get('stripe-signature');
  if (!verifyStripeSignature(raw, sig)) {
    return NextResponse.json({ error: 'Invalid signature.' }, { status: 400 });
  }

  try {
    await handleStripeEvent(JSON.parse(raw));
  } catch {
    return NextResponse.json({ error: 'Handler error.' }, { status: 400 });
  }
  return NextResponse.json({ received: true });
}
