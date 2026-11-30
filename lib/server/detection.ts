/**
 * Drop-detection engine.
 *
 * For each tracked metric we compare the most recent complete day against a
 * trailing baseline (mean of the preceding window). A move that crosses the
 * store's threshold in the harmful direction becomes a Signal. Pure + testable:
 * no I/O here.
 */

import type { AlertSeverity, MetricPoint } from './types';
import { dayKey, shiftDay } from './dates';

export interface Signal {
  metric: string;
  label: string;
  currentValue: number;
  baselineValue: number;
  deltaPct: number;
  severity: AlertSeverity;
  /** Direction that is bad: 'down' for revenue/conversion, 'up' for refunds. */
  harmfulDirection: 'up' | 'down';
}

const BASELINE_WINDOW = 7;

function mean(nums: number[]): number {
  if (!nums.length) return 0;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

function severityFor(absDeltaPct: number, threshold: number): AlertSeverity {
  if (absDeltaPct >= threshold * 2) return 'critical';
  if (absDeltaPct >= threshold) return 'warn';
  return 'info';
}

/** Derived per-day series for a named metric. */
function series(points: MetricPoint[], pick: (p: MetricPoint) => number | undefined): {
  latest: number;
  baseline: number;
  hasData: boolean;
} {
  const latestValue = pick(points[points.length - 1]);
  if (typeof latestValue !== 'number' || !isFinite(latestValue)) return { latest: 0, baseline: 0, hasData: false };
  const vals = points.slice(-BASELINE_WINDOW - 1).map(pick).filter((v): v is number => typeof v === 'number' && isFinite(v));
  if (vals.length < 2) return { latest: 0, baseline: 0, hasData: false };
  const latest = vals[vals.length - 1];
  const window = vals.slice(Math.max(0, vals.length - 1 - BASELINE_WINDOW), vals.length - 1);
  return { latest, baseline: mean(window), hasData: window.length > 0 };
}

function pctChange(current: number, baseline: number): number {
  if (baseline === 0) return current === 0 ? 0 : 100;
  return ((current - baseline) / baseline) * 100;
}

/**
 * Detect harmful drops/spikes across revenue, orders, conversion and refund
 * rate. `thresholdPct` is the minimum harmful move (in %) that trips a signal.
 */
export function detectDrops(points: MetricPoint[], thresholdPct = 12, options: { timeZone?: string; now?: Date; requireFresh?: boolean } = {}): Signal[] {
  const today = dayKey(options.now ?? new Date(), options.timeZone);
  points = points.filter((p) => p.date < today).sort((a, b) => a.date.localeCompare(b.date));
  if (options.requireFresh && points[points.length - 1]?.date !== shiftDay(today, -1)) return [];
  if (points.length < 3) return [];
  const signals: Signal[] = [];

  const consider = (
    metric: string,
    label: string,
    s: { latest: number; baseline: number; hasData: boolean },
    harmful: 'up' | 'down',
  ) => {
    if (!s.hasData) return;
    if (harmful === 'down' && s.baseline <= 0) return;
    const delta = pctChange(s.latest, s.baseline);
    const harmfulMove = harmful === 'down' ? -delta : delta; // positive = bad
    if (harmfulMove >= thresholdPct) {
      signals.push({
        metric,
        label,
        currentValue: round(s.latest),
        baselineValue: round(s.baseline),
        deltaPct: round(delta),
        severity: severityFor(harmfulMove, thresholdPct),
        harmfulDirection: harmful,
      });
    }
  };

  consider('revenue', 'REVENUE', series(points, (p) => p.revenue), 'down');
  consider('orders', 'ORDERS', series(points, (p) => p.orders), 'down');
  consider('adSpend', 'META AD SPEND', series(points, (p) => p.adSpend), 'up');
  consider(
    'conversion',
    'CONVERSION',
    series(points, (p) => p.sessions && p.sessions > 0 ? p.conversionRate : undefined),
    'down',
  );
  consider(
    'refundRate',
    'REFUND RATE',
    series(points, (p) => (p.orders > 0 ? (p.refunds / p.orders) * 100 : undefined)),
    'up',
  );

  return signals;
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}
