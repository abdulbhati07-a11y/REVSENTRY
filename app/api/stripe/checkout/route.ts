import { NextResponse } from 'next/server';
import { configured } from '@/lib/server/env';
import { getCurrentUser } from '@/lib/server/auth';
import { createCheckoutSession } from '@/lib/server/stripe';
import type { PlanId } from '@/lib/server/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PLANS: PlanId[] = ['STARTER', 'GROWTH', 'SCALE'];

export async function POST(req: Request) {
  if (!configured.stripe) {
    return NextResponse.json({ error: 'Billing is not configured on this server.' }, { status: 501 });
  }

  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });

  let body: { plan?: string };
  try {
    body = await req.json();
  } catch {
    body = {};
  }
  const plan = (body.plan ?? '').toUpperCase() as PlanId;
  if (!PLANS.includes(plan)) {
    return NextResponse.json({ error: 'Unknown plan.' }, { status: 400 });
  }

  try {
    const url = await createCheckoutSession({
      userId: user.id,
      email: user.email,
      plan,
      customerId: user.stripeCustomerId,
    });
    return NextResponse.json({ url });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Checkout failed.' },
      { status: 502 },
    );
  }
}
