import { NextResponse } from 'next/server';
import { env } from '@/lib/server/env';
import { getAllStores } from '@/lib/server/db';
import { runPipeline } from '@/lib/server/pipeline';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * Scheduled detection sweep. Point a cron (Vercel Cron, GitHub Actions, etc.)
 * at POST /api/detect with `Authorization: Bearer $CRON_SECRET`. Runs the full
 * ingest → detect → analyze → alert pipeline for every connected store.
 */
export async function POST(req: Request) {
  if (env.cronSecret) {
    const auth = req.headers.get('authorization') ?? '';
    if (auth !== `Bearer ${env.cronSecret}`) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
    }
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

  return NextResponse.json({ ran: results.length, results });
}
