import { NextResponse } from 'next/server';
import { getCurrentUser, publicUser } from '@/lib/server/auth';
import { findStoresByUser } from '@/lib/server/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * The whole meaning of this response is "who is this *for this cookie*", so it
 * must never be held by anything between here and the browser. `force-dynamic`
 * above stops Next caching it on the server, but it emits no directive, and a
 * response with no freshness information is one a shared cache is free to
 * reason about on its own. `private` keeps it out of shared caches entirely,
 * `no-store` keeps it out of the browser's.
 */
const NO_STORE = { 'Cache-Control': 'private, no-store' } as const;

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ user: null }, { headers: NO_STORE });
  const stores = (await findStoresByUser(user.id)).map((s) => ({
    id: s.id,
    shopDomain: s.shopDomain,
    connected: Boolean(s.accessToken),
  }));
  return NextResponse.json({ user: publicUser(user), stores }, { headers: NO_STORE });
}
