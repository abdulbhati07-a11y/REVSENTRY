import { NextResponse } from 'next/server';
import { configured } from '@/lib/server/env';
import { getCurrentUser } from '@/lib/server/auth';
import { createCustomerPortalSession } from '@/lib/server/paddle';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Opens Paddle's hosted customer portal for the signed-in account, so a
 * subscriber can cancel, change their card, or download an invoice without
 * emailing us. Mirrors app/api/stripe/portal/route.ts.
 *
 * The 501 keeps the same meaning it has on the Stripe route: the account is
 * fine and this deployment cannot mint a portal link — a configuration fault,
 * not anything the customer did — so it is reported as one rather than dressed
 * up as a customer error.
 */
export async function POST() {
  if (!configured.paddleApi) {
    return NextResponse.json(
      { error: 'Billing management is not configured.' },
      { status: 501 },
    );
  }

  const user = await getCurrentUser();
  if (!user?.paddleCustomerId) {
    return NextResponse.json({ error: 'No billing account found.' }, { status: 400 });
  }

  try {
    const url = await createCustomerPortalSession(user.paddleCustomerId);
    return NextResponse.json({ url });
  } catch {
    // The upstream body is deliberately not forwarded, unlike the Stripe route
    // next door: a Paddle error carries a request id and internal detail that
    // means nothing to a customer, and the message here is the part they can
    // act on.
    return NextResponse.json({ error: 'Could not open the billing portal.' }, { status: 502 });
  }
}
