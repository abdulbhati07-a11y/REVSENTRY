import { NextResponse } from 'next/server';
import { getCurrentUser, publicUser } from '@/lib/server/auth';
import { findStoresByUser } from '@/lib/server/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ user: null }, { status: 200 });
  const stores = (await findStoresByUser(user.id)).map((s) => ({
    id: s.id,
    shopDomain: s.shopDomain,
    connected: Boolean(s.accessToken),
  }));
  return NextResponse.json({ user: publicUser(user), stores });
}
