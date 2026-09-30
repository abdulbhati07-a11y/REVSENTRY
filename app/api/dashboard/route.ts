import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/server/auth';
import { findStoresByUser } from '@/lib/server/db';
import { computeDashboard, demoDashboard, emptyDashboard } from '@/lib/server/metrics';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Dashboard data for the signed-in account.
 *
 * Three states, deliberately kept distinct:
 *   • no session          → the public demo, which is what the landing preview shows
 *   • session, no store   → emptyDashboard(connected: false)
 *   • session with store  → that store's real metrics, or its empty state
 *
 * These used to collapse into one: any store with under two days of history got
 * the demo constants, so a healthy connection was indistinguishable from a
 * missing one and the dashboard showed another store's numbers as your own.
 */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    // Public/demo view — powers the marketing dashboard without a login.
    return NextResponse.json(demoDashboard());
  }

  const store = (await findStoresByUser(user.id))[0];
  if (!store) return NextResponse.json(emptyDashboard(user.storeName, false));

  return NextResponse.json(await computeDashboard(store, user.storeName));
}
