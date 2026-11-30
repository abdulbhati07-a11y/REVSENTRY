import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/server/auth';
import { findStoresByUser, getAlerts } from '@/lib/server/db';
import { hasPaidAccess } from '@/lib/server/entitlements';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Alert history for the signed-in user's store. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });

  const store = (await findStoresByUser(user.id))[0];
  const connected = Boolean(store?.accessToken);

  // Alert history is the record of the paid feature: detection and delivery only
  // run for an entitled account (the gate in lib/server/pipeline.ts), so the
  // history they produced is withheld from an account that is not paying for it.
  //
  // `entitled` is returned on every branch, and the page branches on it before
  // it renders any empty state. An unpaid account with a connected store would
  // otherwise fall through to "REVSENTRY is watching", which is a claim the
  // server has stopped honouring — the honest thing to say is that monitoring
  // is paused, and only the server knows that.
  if (!hasPaidAccess(user)) {
    return NextResponse.json({ alerts: [], connected, entitled: false });
  }

  if (!store) return NextResponse.json({ alerts: [], connected: false, entitled: true });

  const alerts = (await getAlerts(store.id, 50)).map((a) => ({
    id: a.id,
    createdAt: a.createdAt,
    metric: a.metric,
    deltaPct: a.deltaPct,
    severity: a.severity,
    cause: a.cause ?? null,
    confidence: null,
    analysisSource: a.analysisSource ?? 'rules',
    action: a.action ?? null,
    channelsSent: a.channelsSent,
  }));

  return NextResponse.json({ alerts, connected, entitled: true });
}
