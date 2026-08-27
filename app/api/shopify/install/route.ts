import { randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { configured } from '@/lib/server/env';
import { getCurrentUser } from '@/lib/server/auth';
import { buildInstallUrl, normalizeShop } from '@/lib/server/shopify';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Kick off Shopify OAuth. Requires a logged-in user; ?shop=store.myshopify.com */
export async function GET(req: Request) {
  if (!configured.shopify) {
    return NextResponse.json(
      { error: 'Shopify integration is not configured on this server.' },
      { status: 501 },
    );
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.redirect(new URL('/login', req.url));
  }

  const shopParam = new URL(req.url).searchParams.get('shop') ?? '';
  const shop = normalizeShop(shopParam);
  if (!shop) {
    return NextResponse.json(
      { error: 'Provide a valid ?shop=your-store.myshopify.com' },
      { status: 400 },
    );
  }

  const state = randomBytes(16).toString('hex');
  const res = NextResponse.redirect(buildInstallUrl(shop, state));
  const opts = { httpOnly: true as const, sameSite: 'lax' as const, path: '/', maxAge: 600 };
  res.cookies.set('shopify_state', state, opts);
  res.cookies.set('shopify_shop', shop, opts);
  return res;
}
