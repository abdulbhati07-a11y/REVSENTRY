import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/server/auth';
import { findStoresByUser } from '@/lib/server/db';
import { computeDashboard, demoDashboard } from '@/lib/server/metrics';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Dashboard data for the signed-in account.
 *
 * Three states, and the difference between the first two is the whole point:
 *   • no store linked      → the sample dashboard. This is the onboarding a new
 *                            customer sees, so it shows what the product does.
 *                            `connected: false` is what tells /app to put the
 *                            Connect card above it.
 *   • store, nothing in it → an explicit empty state, because this merchant's
 *                            store really does have no orders yet and showing
 *                            them sample figures would be a lie about their own
 *                            business.
 *   • store with history   → that store's real metrics.
 *
 * The bug this replaces collapsed all three: any connected store with under two
 * days of history silently received the sample constants, so a merchant looking
 * at their own dashboard was reading another store's numbers.
 */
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
