import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { configured } from '@/lib/server/env';
import { getCurrentUser } from '@/lib/server/auth';
import { normalizeShop, verifyOAuthHmac, exchangeToken, registerWebhooks } from '@/lib/server/shopify';
import { findStoreByDomain, newId, upsertStore } from '@/lib/server/db';
import { ingestOrders } from '@/lib/server/shopify';
import type { Store } from '@/lib/server/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  if (!configured.shopify) {
    return NextResponse.json({ error: 'Shopify not configured.' }, { status: 501 });
  }

  const url = new URL(req.url);
  const params = url.searchParams;

  if (!verifyOAuthHmac(params)) {
    return NextResponse.json({ error: 'HMAC validation failed.' }, { status: 401 });
  }

  const shop = normalizeShop(params.get('shop') ?? '');
  const code = params.get('code');
  const state = params.get('state');
  if (!shop || !code) {
    return NextResponse.json({ error: 'Missing shop or code.' }, { status: 400 });
  }

  const jar = cookies();
  if (!state || state !== jar.get('shopify_state')?.value || shop !== jar.get('shopify_shop')?.value) {
    return NextResponse.json({ error: 'Invalid OAuth state.' }, { status: 403 });
  }

  const user = await getCurrentUser();
  if (!user) return NextResponse.redirect(new URL('/login', req.url));

  const accessToken = await exchangeToken(shop, code);

  const existing = await findStoreByDomain(shop);
  const store: Store = {
    id: existing?.id ?? newId(),
    userId: user.id,
    shopDomain: shop,
    accessToken,
    installedAt: new Date().toISOString(),
    dropThresholdPct: existing?.dropThresholdPct ?? 12,
  };
  await upsertStore(store);

  // Register order/refund webhooks so Shopify pushes events to us, and pull a
  // backfill of recent orders. Both are best-effort — the cron sweep catches up.
  try {
    await registerWebhooks(store);
  } catch {
    // registration is retried on the next OAuth pass
  }

  try {
    await ingestOrders(store);
  } catch {
    // first ingest is best-effort; the cron/webhook will catch up
  }

  const res = NextResponse.redirect(new URL('/app?connected=1', req.url));
  res.cookies.set('shopify_state', '', { path: '/', maxAge: 0 });
  res.cookies.set('shopify_shop', '', { path: '/', maxAge: 0 });
  return res;
}
