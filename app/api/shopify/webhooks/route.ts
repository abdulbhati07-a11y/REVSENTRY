import { NextResponse } from 'next/server';
import { configured } from '@/lib/server/env';
import { verifyWebhookHmac } from '@/lib/server/shopify';
import { findStoreByDomain } from '@/lib/server/db';
import { runPipeline } from '@/lib/server/pipeline';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Shopify webhook sink (orders/create, orders/updated, refunds/create, …).
 * Verifies HMAC on the raw body, then re-ingests + runs detection for the shop.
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

  try {
    await runPipeline(store);
  } catch {
    // Always 200 so Shopify doesn't retry-storm; errors are handled by cron.
  }
  return NextResponse.json({ ok: true });
}
