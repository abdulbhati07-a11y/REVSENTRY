/**
 * Detection pipeline: ingest → detect → analyze → alert. Shared by the cron
 * endpoint (/api/detect) and Shopify webhooks. De-dupes alerts so a persistent
 * drop doesn't re-fire every run (one alert per metric per 6h).
 *
 * Detection is the paid product. Both entry points reach the entitlement gate
 * below rather than checking for themselves, so the sweep and the webhooks
 * cannot drift into disagreeing about who is entitled.
 */

import { configured } from './env';
import { findUserById, getMetrics, insertAlert, newId, recentAlertExists, updateStore } from './db';
import { detectDrops } from './detection';
import { analyzeCause } from './ai';
import { dispatchAlert } from './alerts';
import { entitledPlan, hasPaidAccess } from './entitlements';
import { ingestOrders } from './shopify';
import type { Alert, Store } from './types';
import { dayKey } from './dates';

const DEDUPE_WINDOW = 6 * 60 * 60 * 1000; // 6h

export interface PipelineResult {
  ingestedDays: number;
  signals: number;
  alerts: Alert[];
  /**
   * Why ingestion failed, when it did.
   *
   * Ingestion is best-effort: a failure must not block detection on data already
   * stored, so it is caught rather than thrown. It must not vanish either. A
   * swallowed failure reported as `ingestedDays: 0`, which is byte-identical to
   * a store that simply had no orders — and that is exactly how every Shopify
   * Admin API call being refused for months stayed invisible. Reported here
   * instead, so the sweep names the store and the reason.
   */
  ingestError?: string;
  /**
   * Set when detection was deliberately not run, so a caller can tell "looked
   * and found nothing" apart from "did not look". Without it the sweep's JSON
   * response would report `signals: 0` for a store that was skipped, which
   * reads as a clean day rather than a paused one.
   */
  skipped?: 'not-entitled' | 'sync-failed';
}

export async function runPipeline(store: Store): Promise<PipelineResult> {
  let ingestedDays = 0;
  let ingestError: string | undefined;
  if (!configured.shopify && process.env.NODE_ENV === 'production') {
    ingestError = 'Shopify API credentials are missing; sync and detection are paused';
    await updateStore(store.id, { syncError: ingestError });
    return { ingestedDays, signals: 0, alerts: [], ingestError, skipped: 'sync-failed' };
  }
  if (configured.shopify && store.accessToken) {
    try {
      ingestedDays = await ingestOrders(store);
    } catch (err) {
      // Keep the failure visible and pause fresh alerts until reconciliation
      // succeeds. Historical data alone cannot establish the current signal.
      ingestError = err instanceof Error ? err.message : String(err);
      await updateStore(store.id, { syncError: ingestError });
    }
  }

  const user = await findUserById(store.userId);

  // Monitoring — detection, analysis and delivery — is what the plans sell, so
  // it stops here for an account that is not entitled. Ingestion above is left
  // free on purpose: it is what keeps the dashboard, a surface that stays free,
  // showing real numbers rather than an empty one, and it is a single daily
  // Admin API pass rather than a running cost.
  //
  // A store whose owner row cannot be resolved is not entitled either.
  // `hasPaidAccess` already answers false for a missing user, and that is the
  // right direction to fail in: entitlement cannot be established, and an alert
  // for a store nobody owns has nobody to reach.
  //
  // Returning here rather than running detection with no channels attached is
  // the point. An alert no one is told about is not a delivered alert, and
  // writing one to the table would only make /alerts claim a history the
  // account has not paid for.
  if (!hasPaidAccess(user)) {
    return { ingestedDays, signals: 0, alerts: [], ingestError, skipped: 'not-entitled' };
  }
  // Never describe stale history as a new observation after a failed sync.
  if (ingestError) return { ingestedDays, signals: 0, alerts: [], ingestError, skipped: 'sync-failed' };

  const today = dayKey(new Date(), store.timeZone);
  const points = (await getMetrics(store.id)).filter((p) => p.date < today);
  const signals = detectDrops(points, store.dropThresholdPct, { timeZone: store.timeZone, requireFresh: true });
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
      analysisSource: analysis.source,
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

  return { ingestedDays, signals: signals.length, alerts: created, ingestError };
}
