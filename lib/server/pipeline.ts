/**
 * Detection pipeline: ingest → detect → analyze → alert. Shared by the cron
 * endpoint (/api/detect) and Shopify webhooks. De-dupes alerts so a persistent
 * drop doesn't re-fire every run (one alert per metric per 6h).
 */

import { configured } from './env';
import { findUserById, getMetrics, insertAlert, newId, recentAlertExists } from './db';
import { detectDrops } from './detection';
import { analyzeCause } from './ai';
import { dispatchAlert } from './alerts';
import { entitledPlan } from './entitlements';
import { ingestOrders } from './shopify';
import type { Alert, Store } from './types';

const DEDUPE_WINDOW = 6 * 60 * 60 * 1000; // 6h

export interface PipelineResult {
  ingestedDays: number;
  signals: number;
  alerts: Alert[];
}

export async function runPipeline(store: Store): Promise<PipelineResult> {
  let ingestedDays = 0;
  if (configured.shopify && store.accessToken) {
    try {
      ingestedDays = await ingestOrders(store);
    } catch {
      // ingestion failure shouldn't block detection on existing data
    }
  }

  const points = await getMetrics(store.id);
  const signals = detectDrops(points, store.dropThresholdPct);
  const user = await findUserById(store.userId);
  const created: Alert[] = [];

  for (const signal of signals) {
    // Probe with signal.label — the same value persisted as alert.metric below.
    // recentAlertExists compares metric strings exactly, so probing with the
    // lowercase key (signal.metric) would never match and dedupe would never fire.
    if (await recentAlertExists(store.id, signal.label, DEDUPE_WINDOW)) continue;

    const analysis = await analyzeCause(signal, store, points);
    const alert: Alert = {
      id: newId(),
      storeId: store.id,
      createdAt: new Date().toISOString(),
      metric: signal.label,
      currentValue: signal.currentValue,
      baselineValue: signal.baselineValue,
      deltaPct: signal.deltaPct,
      severity: signal.severity,
      cause: analysis.cause,
      confidence: analysis.confidence,
      action: analysis.action,
      channelsSent: [],
    };

    // Gated on the *entitled* plan, not the stored one. `user.plan` records
    // what was bought and survives cancellation, so passing it straight through
    // would keep sending Slack and SMS for an account that stopped paying.
    alert.channelsSent = await dispatchAlert(alert, entitledPlan(user), {
      email: user?.alertEmail ?? user?.email,
      phone: user?.alertPhone,
    });

    await insertAlert(alert);
    created.push(alert);
  }

  return { ingestedDays, signals: signals.length, alerts: created };
}
