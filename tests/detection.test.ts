/**
 * Priority 1 — detection engine (lib/server/detection.ts).
 *
 * These expectations are derived from the implementation, not invented:
 *
 *   • `detectDrops` returns [] for fewer than 3 points.
 *   • A metric's value series drops non-finite entries; fewer than 2 usable
 *     values means "no data" and is never reported.
 *   • The baseline is the mean of the up-to-7 usable values *preceding* the
 *     latest one (BASELINE_WINDOW = 7).
 *   • `pctChange` treats a zero baseline as a +100% move when current is
 *     non-zero, and as 0% when both are zero.
 *   • A signal fires when the move in the harmful direction is >= threshold.
 *   • Severity: >= 2x threshold → critical, >= 1x → warn, otherwise info.
 *     Because of the firing gate, `info` is unreachable through this entry
 *     point — asserted explicitly at the bottom of this file.
 */

import { describe, expect, it } from 'vitest';
import { detectDrops, type Signal } from '@/lib/server/detection';
import { days, ramp } from './helpers/support';

const THRESHOLD = 12;

/** The signal for one metric, or undefined when that metric did not fire. */
function signalFor(signals: Signal[], metric: string): Signal | undefined {
  return signals.find((s) => s.metric === metric);
}

const revenue = (v: number) => ({ revenue: v });
const orders = (v: number) => ({ orders: v });

/* ================================ revenue ================================ */

describe('detection — revenue', () => {
  it('stays silent when revenue is flat', () => {
    expect(detectDrops(ramp(1000, 1000, revenue), THRESHOLD)).toEqual([]);
  });

  it('stays silent when revenue rises', () => {
    expect(detectDrops(ramp(1000, 1200, revenue), THRESHOLD)).toEqual([]);
  });

  it('reports a decline beyond the threshold with its baseline and delta', () => {
    const signal = signalFor(detectDrops(ramp(1000, 800, revenue), THRESHOLD), 'revenue');
    expect(signal).toMatchObject({
      metric: 'revenue',
      label: 'REVENUE',
      currentValue: 800,
      baselineValue: 1000,
      deltaPct: -20,
      severity: 'warn',
      harmfulDirection: 'down',
    });
  });

  it('stays silent just below the threshold', () => {
    // 881 vs 1000 → −11.9%
    expect(signalFor(detectDrops(ramp(1000, 881, revenue), THRESHOLD), 'revenue')).toBeUndefined();
  });

  it('fires exactly at the threshold (boundary is inclusive)', () => {
    // 880 vs 1000 → exactly −12%
    const signal = signalFor(detectDrops(ramp(1000, 880, revenue), THRESHOLD), 'revenue');
    expect(signal?.deltaPct).toBe(-12);
    expect(signal?.severity).toBe('warn');
  });

  it('stays at warn just below twice the threshold', () => {
    // 761 vs 1000 → −23.9%
    expect(signalFor(detectDrops(ramp(1000, 761, revenue), THRESHOLD), 'revenue')?.severity).toBe(
      'warn',
    );
  });

  it('escalates to critical exactly at twice the threshold', () => {
    // 760 vs 1000 → exactly −24%
    const signal = signalFor(detectDrops(ramp(1000, 760, revenue), THRESHOLD), 'revenue');
    expect(signal?.deltaPct).toBe(-24);
    expect(signal?.severity).toBe('critical');
  });

  it('escalates to critical well beyond the threshold', () => {
    expect(signalFor(detectDrops(ramp(1000, 700, revenue), THRESHOLD), 'revenue')?.severity).toBe(
      'critical',
    );
  });

  it('treats a rise from a zero baseline as a rise, not a drop', () => {
    // pctChange(x, 0) is +100%, and the harmful direction for revenue is down.
    expect(signalFor(detectDrops(ramp(0, 500, revenue), THRESHOLD), 'revenue')).toBeUndefined();
  });

  it('stays silent when baseline and current are both zero', () => {
    expect(signalFor(detectDrops(ramp(0, 0, revenue), THRESHOLD), 'revenue')).toBeUndefined();
  });

  it('reports a total collapse against a very small baseline', () => {
    // 0 vs 0.01 → −100%
    const signal = signalFor(detectDrops(ramp(0.01, 0, revenue), THRESHOLD), 'revenue');
    expect(signal?.deltaPct).toBe(-100);
    expect(signal?.severity).toBe('critical');
    expect(signal?.baselineValue).toBe(0.01);
  });

  it('rounds reported values to two decimals', () => {
    // 3.333… vs 10 → −66.67%
    const signal = signalFor(detectDrops(ramp(10, 3.333333, revenue), THRESHOLD), 'revenue');
    expect(signal?.deltaPct).toBe(-66.67);
    expect(signal?.currentValue).toBe(3.33);
  });

  it('reports a very large percentage change', () => {
    const signal = signalFor(detectDrops(ramp(1000, 1, revenue), THRESHOLD), 'revenue');
    expect(signal?.deltaPct).toBe(-99.9);
    expect(signal?.severity).toBe('critical');
  });

  it('honours a custom threshold', () => {
    const series = ramp(1000, 925, revenue); // −7.5%
    // 7.5 >= 5 fires, and 7.5 is below 2x (=10) so it stays warn.
    expect(signalFor(detectDrops(series, 5), 'revenue')?.severity).toBe('warn');
    // 7.5 < 10 never fires.
    expect(signalFor(detectDrops(series, 10), 'revenue')).toBeUndefined();
  });

  it('scales the severity tiers to a custom threshold', () => {
    const series = ramp(1000, 900, revenue); // −10%, exactly 2x a threshold of 5
    expect(signalFor(detectDrops(series, 5), 'revenue')?.severity).toBe('critical');
  });
});

/* ================================= orders ================================ */

describe('detection — orders', () => {
  it('stays silent when order volume is flat', () => {
    expect(signalFor(detectDrops(ramp(100, 100, orders), THRESHOLD), 'orders')).toBeUndefined();
  });

  it('reports a harmful decline', () => {
    const signal = signalFor(detectDrops(ramp(100, 80, orders), THRESHOLD), 'orders');
    expect(signal).toMatchObject({
      metric: 'orders',
      label: 'ORDERS',
      deltaPct: -20,
      severity: 'warn',
      harmfulDirection: 'down',
    });
  });

  it('fires exactly at the threshold', () => {
    const signal = signalFor(detectDrops(ramp(100, 88, orders), THRESHOLD), 'orders');
    expect(signal?.deltaPct).toBe(-12);
    expect(signal?.severity).toBe('warn');
  });

  it('stays silent just below the threshold', () => {
    expect(signalFor(detectDrops(ramp(100, 89, orders), THRESHOLD), 'orders')).toBeUndefined();
  });

  it('treats a rise from a zero baseline as a rise', () => {
    expect(signalFor(detectDrops(ramp(0, 5, orders), THRESHOLD), 'orders')).toBeUndefined();
  });
});

/* =============================== conversion =============================== */

describe('detection — conversion rate', () => {
  /** conversion = orders / sessions × 100 */
  const conv = (o: number, s: number) => () => ({ orders: o, sessions: s, conversionRate: s > 0 ? o / s * 100 : undefined });

  it('stays silent when conversion is flat', () => {
    const series = days(8, () => conv(10, 1000)());
    expect(signalFor(detectDrops(series, THRESHOLD), 'conversion')).toBeUndefined();
  });

  it('reports a conversion decline', () => {
    // 1.0% → 0.8%
    const series = days(8, (i) => (i < 7 ? conv(10, 1000)() : conv(8, 1000)()));
    const signal = signalFor(detectDrops(series, THRESHOLD), 'conversion');
    expect(signal).toMatchObject({
      metric: 'conversion',
      label: 'CONVERSION',
      deltaPct: -20,
      severity: 'warn',
      harmfulDirection: 'down',
    });
  });

  it('fires exactly at the conversion threshold', () => {
    // 1.0% → 0.88%
    const series = days(8, (i) => (i < 7 ? conv(10, 1000)() : conv(8.8, 1000)()));
    const signal = signalFor(detectDrops(series, THRESHOLD), 'conversion');
    expect(signal?.deltaPct).toBe(-12);
    expect(signal?.severity).toBe('warn');
  });

  it('stays silent just below the conversion threshold', () => {
    // 1.0% → 0.881%
    const series = days(8, (i) => (i < 7 ? conv(10, 1000)() : conv(8.81, 1000)()));
    expect(signalFor(detectDrops(series, THRESHOLD), 'conversion')).toBeUndefined();
  });

  it('ignores days with no session count', () => {
    const series = days(8, () => ({ orders: 10 }));
    expect(signalFor(detectDrops(series, THRESHOLD), 'conversion')).toBeUndefined();
  });

  it('ignores days with zero sessions rather than dividing by zero', () => {
    const series = days(8, (i) => (i < 7 ? conv(10, 1000)() : conv(2, 0)()));
    expect(signalFor(detectDrops(series, THRESHOLD), 'conversion')).toBeUndefined();
  });
});

/* ============================== refund rate =============================== */

describe('detection — refund rate', () => {
  /** refundRate = refunds / orders × 100 */
  const refunds = (r: number) => ({ orders: 100, refunds: r });

  it('stays silent when the refund rate is flat', () => {
    const series = days(8, () => refunds(1));
    expect(signalFor(detectDrops(series, THRESHOLD), 'refundRate')).toBeUndefined();
  });

  it('reports a rising refund rate as harmful', () => {
    // 1% → 2%
    const series = days(8, (i) => refunds(i < 7 ? 1 : 2));
    const signal = signalFor(detectDrops(series, THRESHOLD), 'refundRate');
    expect(signal).toMatchObject({
      metric: 'refundRate',
      label: 'REFUND RATE',
      deltaPct: 100,
      severity: 'critical',
      harmfulDirection: 'up',
    });
  });

  it('stays silent when the refund rate falls', () => {
    const series = days(8, (i) => refunds(i < 7 ? 1 : 0.5));
    expect(signalFor(detectDrops(series, THRESHOLD), 'refundRate')).toBeUndefined();
  });

  it('fires exactly at the refund-rate threshold', () => {
    // 1% → 1.12%
    const series = days(8, (i) => refunds(i < 7 ? 1 : 1.12));
    const signal = signalFor(detectDrops(series, THRESHOLD), 'refundRate');
    expect(signal?.deltaPct).toBe(12);
    expect(signal?.severity).toBe('warn');
  });

  it('stays silent just below the refund-rate threshold', () => {
    const series = days(8, (i) => refunds(i < 7 ? 1 : 1.11));
    expect(signalFor(detectDrops(series, THRESHOLD), 'refundRate')).toBeUndefined();
  });

  it('reports a jump from a zero baseline as a full 100% increase', () => {
    // Harmful direction is up, so a zero baseline *does* trip here.
    const series = days(8, (i) => refunds(i < 7 ? 0 : 1));
    const signal = signalFor(detectDrops(series, THRESHOLD), 'refundRate');
    expect(signal?.deltaPct).toBe(100);
    expect(signal?.severity).toBe('critical');
  });

  it('ignores days with no orders rather than dividing by zero', () => {
    const series = days(8, (i) => ({ orders: i < 7 ? 100 : 0, refunds: 1 }));
    expect(signalFor(detectDrops(series, THRESHOLD), 'refundRate')).toBeUndefined();
  });
});

/* ================================ severity =============================== */

describe('detection — severity tiers', () => {
  const severityAt = (latest: number) =>
    signalFor(detectDrops(ramp(1000, latest, revenue), THRESHOLD), 'revenue')?.severity;

  it('is warn at exactly 1x the threshold', () => {
    expect(severityAt(880)).toBe('warn'); // −12%
  });

  it('is warn between 1x and 2x', () => {
    expect(severityAt(820)).toBe('warn'); // −18%
  });

  it('is warn immediately below 2x', () => {
    expect(severityAt(761)).toBe('warn'); // −23.9%
  });

  it('is critical at exactly 2x the threshold', () => {
    expect(severityAt(760)).toBe('critical'); // −24%
  });

  it('is critical beyond 2x', () => {
    expect(severityAt(500)).toBe('critical'); // −50%
  });

  it('never emits info through the public entry point', () => {
    // The firing gate is `harmfulMove >= threshold`, but severityFor only
    // returns 'info' below that same threshold — so 'info' is unreachable here.
    const deltas = [880, 900, 890, 885, 881, 750, 700, 1, 0];
    const severities = deltas.map(severityAt).filter(Boolean);
    expect(severities).not.toContain('info');
  });
});

/* ============================ historical data ============================ */

describe('detection — historical data handling', () => {
  it('returns nothing for an empty history', () => {
    expect(detectDrops([], THRESHOLD)).toEqual([]);
  });

  it('returns nothing below the three-point minimum', () => {
    expect(detectDrops(days(1, () => ({ revenue: 1000 })), THRESHOLD)).toEqual([]);
    expect(detectDrops(days(2, () => ({ revenue: 1000 })), THRESHOLD)).toEqual([]);
  });

  it('detects with exactly three points, using the two preceding days as baseline', () => {
    const series = days(3, (i) => ({ revenue: i < 2 ? 1000 : 800 }));
    const signal = signalFor(detectDrops(series, THRESHOLD), 'revenue');
    expect(signal?.baselineValue).toBe(1000);
    expect(signal?.deltaPct).toBe(-20);
  });

  it('caps the baseline window at the seven days before the latest', () => {
    // Days 0-2 are zeroes; a naive mean over the whole history would hide the
    // drop. Only days 3-9 (all 1000) should form the baseline.
    const series = days(11, (i) => ({ revenue: i < 3 ? 0 : i < 10 ? 1000 : 800 }));
    const signal = signalFor(detectDrops(series, THRESHOLD), 'revenue');
    expect(signal?.baselineValue).toBe(1000);
    expect(signal?.deltaPct).toBe(-20);
  });

  it('skips days with a missing metric value', () => {
    // Indices 0-3 have no revenue at all; the seven 1000s plus the 800 remain.
    const series = days(12, (i) => ({ revenue: i < 4 ? (undefined as unknown as number) : i < 11 ? 1000 : 800 }));
    const signal = signalFor(detectDrops(series, THRESHOLD), 'revenue');
    expect(signal?.baselineValue).toBe(1000);
    expect(signal?.deltaPct).toBe(-20);
  });

  it('stays silent when only one usable value exists', () => {
    const series = days(5, (i) => ({
      revenue: i === 4 ? 500 : (undefined as unknown as number),
    }));
    expect(signalFor(detectDrops(series, THRESHOLD), 'revenue')).toBeUndefined();
  });

  it('stays silent when the metric is absent from every day', () => {
    const series = days(8, () => ({ revenue: undefined as unknown as number }));
    expect(detectDrops(series, THRESHOLD)).toEqual([]);
  });

  it('stays silent across an all-zero history', () => {
    expect(detectDrops(days(8, () => ({ revenue: 0, orders: 0 })), THRESHOLD)).toEqual([]);
  });

  it('reports every metric that trips in a single pass', () => {
    // Orders fall while sessions hold, so conversion falls with them — all four
    // metrics trip off one shaped week.
    const series = days(8, (i) => ({
      revenue: i < 7 ? 1000 : 700,
      orders: i < 7 ? 100 : 70,
      refunds: i < 7 ? 1 : 4,
      sessions: 1000,
      conversionRate: i < 7 ? 10 : 7,
    }));
    const metrics = detectDrops(series, THRESHOLD).map((s) => s.metric).sort();
    expect(metrics).toEqual(['conversion', 'orders', 'refundRate', 'revenue']);
  });
});
