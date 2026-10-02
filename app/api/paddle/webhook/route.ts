import { NextResponse } from 'next/server';
import { configured } from '@/lib/server/env';
import { handlePaddleEvent, verifyPaddleSignature } from '@/lib/server/paddle';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Paddle notification destination. Mirrors app/api/stripe/webhook/route.ts.
 *
 * The 501 matters: Paddle treats *any* non-2xx as a failed delivery and retries,
 * so an endpoint that answers 200 to events it silently dropped would have those
 * events marked delivered and never re-sent. Refusing loudly is the only safe
 * failure mode here.
 */
export async function POST(req: Request) {
  if (!configured.paddleWebhook) {
    return NextResponse.json({ error: 'Billing webhook not configured.' }, { status: 501 });
  }

  // Read the body exactly once, as text: the signature covers the raw bytes, so
  // parsing first would make verification impossible.
  const raw = await req.text();
  if (!verifyPaddleSignature(raw, req.headers.get('paddle-signature'))) {
    return NextResponse.json({ error: 'Invalid signature.' }, { status: 400 });
  }

  try {
    await handlePaddleEvent(JSON.parse(raw));
  } catch {
    return NextResponse.json({ error: 'Handler error.' }, { status: 400 });
  }
  return NextResponse.json({ received: true });
}
