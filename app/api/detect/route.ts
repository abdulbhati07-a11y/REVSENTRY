import { NextResponse } from 'next/server';
import { env } from '@/lib/server/env';
import { getAllStores, pruneRateLimits } from '@/lib/server/db';
import { RATE_LIMIT_RETENTION_MS } from '@/lib/server/rateLimit';
import { runPipeline } from '@/lib/server/pipeline';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * Scheduled detection sweep. Point a cron (Vercel Cron, GitHub Actions, etc.)
 * at this endpoint with `Authorization: Bearer $CRON_SECRET`. Runs the full
 * ingest → detect → analyze → alert pipeline for every connected store.
 *
 * Both verbs share this one implementation. Vercel Cron issues a GET (it cannot
 * be configured to POST), while every other scheduler — including the curl
 * example in DEPLOYMENT.md — uses POST. Routing them through a single function
 * is what keeps authentication and pipeline behaviour from drifting apart
 * between the two: there is no second copy to fall out of step. Note that GET
 * is authenticated exactly like POST; the verb buys no trust.
 */
async function runSweep(req: Request) {
  const auth = req.headers.get('authorization') ?? '';

  if (!env.cronSecret) {
    // Fail CLOSED. Without a configured secret this endpoint would let anyone
    // trigger a full ingest → detect → alert sweep across every connected store
    // (Shopify Admin API quota burn, plus real Slack/SMS/email alerts sent to
    // customers). Production rejects rather than running open. Local dev stays
    // callable so the sweep can still be exercised without a secret.
    if (process.env.NODE_ENV === 'production') {
      return NextResponse.json(
        { error: 'Detection sweep is disabled: CRON_SECRET is not configured.' },
        { status: 503 },
      );
    }
  } else if (auth !== `Bearer ${env.cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  const stores = await getAllStores();
  const results = [];
  for (const store of stores) {
    try {
      const r = await runPipeline(store);
      results.push({ store: store.shopDomain, ...r, alerts: r.alerts.length });
    } catch (err) {
      results.push({ store: store.shopDomain, error: err instanceof Error ? err.message : 'failed' });
    }
  }

  // Housekeeping: drop rate-limit windows that closed over a day ago so
  // `rate_limits` does not grow without bound — nothing else ever clears them.
  // Best-effort and deliberately absent from the response: a failure here is not
  // a sweep failure, and it must never withhold an alert.
  try {
    await pruneRateLimits(new Date(Date.now() - RATE_LIMIT_RETENTION_MS));
  } catch {
    /* housekeeping only — never affects the sweep result */
  }

  return NextResponse.json({ ran: results.length, results });
}

/** Vercel Cron's verb — see the note on runSweep above. */
export async function GET(req: Request) {
  return runSweep(req);
}

/** Every other scheduler's verb, and the documented manual invocation. */
export async function POST(req: Request) {
  return runSweep(req);
}
