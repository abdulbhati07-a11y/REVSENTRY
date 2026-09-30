import { NextResponse } from 'next/server';
import { configured } from '@/lib/server/env';
import { verifyWebhookHmac } from '@/lib/server/shopify';
import { disconnectStore, findStoreByDomain } from '@/lib/server/db';
import { runPipeline } from '@/lib/server/pipeline';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Shopify webhook sink (orders/create, orders/updated, refunds/create, …).
 * Verifies HMAC on the raw body, then re-ingests + runs detection for the shop.
 *
 * `app/uninstalled` is the exception: it disconnects the store instead of
 * running the pipeline (see the branch below).
 */
export async function POST(req: Request) {
  const raw = await req.text();
  const hmac = req.headers.get('x-shopify-hmac-sha256');

  if (!configured.shopify || !verifyWebhookHmac(raw, hmac)) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  const shopDomain = req.headers.get('x-shopify-shop-domain');
  const store = shopDomain ? await findStoreByDomain(shopDomain) : undefined;
  if (!store) return NextResponse.json({ ok: true, skipped: 'unknown shop' });

  // The merchant removed the app, so the token we hold is already dead. Drop it
  // and stop here: running the pipeline would ingest with a revoked token, and
  // could raise an alert against a store we are no longer entitled to read.
  if (req.headers.get('x-shopify-topic') === 'app/uninstalled') {
    try {
      await disconnectStore(store.id);
    } catch {
      // Same contract as below — always 200 so Shopify doesn't retry-storm.
    }
    return NextResponse.json({ ok: true, disconnected: true });
  }

  try {
    await runPipeline(store);
  } catch {
    // Always 200 so Shopify doesn't retry-storm; errors are handled by cron.
  }
  return NextResponse.json({ ok: true });
}
