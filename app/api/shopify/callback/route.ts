import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { configured } from '@/lib/server/env';
import { getCurrentUser } from '@/lib/server/auth';
import {
  normalizeShop,
  verifyOAuthHmac,
  exchangeToken,
  registerWebhooks,
  type OfflineToken,
} from '@/lib/server/shopify';
import { findStoreByDomain, newId, upsertStore, updateStore } from '@/lib/server/db';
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

  const existing = await findStoreByDomain(shop);

  // A store row is keyed on shop_domain globally (schema.sql), so without this
  // guard a second account completing OAuth on an already-linked shop would
  // take it over — and inherit its entire metric and alert history with it.
  // Ownership is established only by the account that linked the store first.
  //
  // Checked before the code is exchanged: a request that is going to be refused
  // should not spend the merchant's one-time code or cost a Shopify round trip.
  if (existing && existing.userId !== user.id) {
    return NextResponse.json(
      { error: 'This store is already connected to another account.' },
      { status: 409 },
    );
  }

  // Shopify rejecting the code — expired, already redeemed, or issued against
  // different credentials — is an expected outcome rather than a crash. Left
  // uncaught it surfaced as a raw 500 with nothing to act on.
  let token: OfflineToken;
  try {
    token = await exchangeToken(shop, code);
  } catch {
    return NextResponse.json(
      { error: 'Could not complete the Shopify install.' },
      { status: 502 },
    );
  }

  const store: Store = {
    id: existing?.id ?? newId(),
    userId: user.id,
    shopDomain: shop,
    accessToken: token.accessToken,
    // The refresh pair has to be stored with the access token, not after it.
    // Shopify's offline token now lives about an hour; a row that keeps only the
    // access token starts returning 403 with nothing on it able to renew, which
    // is precisely how this install path used to fail — silently, for the whole
    // life of the store.
    refreshToken: token.refreshToken,
    tokenExpiresAt: token.expiresAt,
    installedAt: new Date().toISOString(),
    dropThresholdPct: existing?.dropThresholdPct ?? 12,
    currency: existing?.currency,
    timeZone: existing?.timeZone,
    lastSyncedAt: existing?.lastSyncedAt,
    syncError: existing?.syncError,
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
  } catch (error) {
    await updateStore(store.id, { syncError: error instanceof Error ? error.message : 'Initial sync failed' });
  }

  const res = NextResponse.redirect(new URL('/app?connected=1', req.url));
  res.cookies.set('shopify_state', '', { path: '/', maxAge: 0 });
  res.cookies.set('shopify_shop', '', { path: '/', maxAge: 0 });
  return res;
}
