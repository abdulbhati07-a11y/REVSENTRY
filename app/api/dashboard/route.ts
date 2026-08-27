import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/server/auth';
import { findStoresByUser } from '@/lib/server/db';
import { computeDashboard, demoDashboard } from '@/lib/server/metrics';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    // Public/demo view — powers the marketing dashboard without a login.
    return NextResponse.json(demoDashboard());
  }

  const store = (await findStoresByUser(user.id))[0];
  if (!store) return NextResponse.json(demoDashboard(user.storeName));

  return NextResponse.json(await computeDashboard(store, user.storeName));
}
