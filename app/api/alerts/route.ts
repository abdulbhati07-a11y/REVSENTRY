import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/server/auth';
import { findStoresByUser, getAlerts } from '@/lib/server/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Alert history for the signed-in user's store. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });

  const store = (await findStoresByUser(user.id))[0];
  if (!store) return NextResponse.json({ alerts: [], connected: false });

  const alerts = (await getAlerts(store.id, 50)).map((a) => ({
    id: a.id,
    createdAt: a.createdAt,
    metric: a.metric,
    deltaPct: a.deltaPct,
    severity: a.severity,
    cause: a.cause ?? null,
    confidence: a.confidence ?? null,
    action: a.action ?? null,
    channelsSent: a.channelsSent,
  }));

  return NextResponse.json({ alerts, connected: Boolean(store.accessToken) });
}
