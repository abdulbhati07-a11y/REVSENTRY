/**
 * Aggregates stored metric points into the exact shape the dashboard UI props
 * expect (mirrors lib/constants). When a store has no ingested data yet, it
 * returns the demo constants so the experience still renders.
 */

import {
  METRICS as DEMO_METRICS,
  ACTIVITY as DEMO_ACTIVITY,
  SIGNAL as DEMO_SIGNAL,
  INSIGHT as DEMO_INSIGHT,
  STATUS_LINE as DEMO_STATUS,
} from '@/lib/constants';
import { getAlerts, getMetrics } from './db';
import { detectDrops } from './detection';
import type { Store } from './types';

export interface DashboardData {
  live: boolean;
  storeName: string;
  metrics: { key: string; label: string; value: string; delta: string; trend: 'up' | 'down' }[];
  activity: { time: string; tag: string; text: string; tone: 'ok' | 'warn' }[];
  signal: { headline: string; metric: string; delta: string; chain: string[] };
  insight: {
    system: string;
    status: string;
    causeLabel: string;
    cause: string;
    confidenceLabel: string;
    confidence: string;
    actionLabel: string;
    action: string;
  };
  statusLine: { label: string; value: string }[];
}

const demo: DashboardData = {
  live: false,
  storeName: 'Demo Store',
  metrics: DEMO_METRICS.map((m) => ({ ...m })),
  activity: DEMO_ACTIVITY.map((a) => ({ ...a })),
  signal: { ...DEMO_SIGNAL, chain: [...DEMO_SIGNAL.chain] },
  insight: { ...DEMO_INSIGHT },
  statusLine: DEMO_STATUS.map((s) => ({ ...s })),
};

export function demoDashboard(storeName?: string): DashboardData {
  return storeName ? { ...demo, storeName } : demo;
}

function money(n: number): string {
  if (n >= 1000) return `$${(n / 1000).toFixed(1)}K`;
  return `$${n.toFixed(2)}`;
}

function pct(current: number, baseline: number): { delta: string; trend: 'up' | 'down' } {
  if (baseline === 0) return { delta: '+0%', trend: 'up' };
  const d = ((current - baseline) / baseline) * 100;
  return { delta: `${d >= 0 ? '+' : ''}${d.toFixed(1)}%`, trend: d >= 0 ? 'up' : 'down' };
}

/** Build live dashboard data for a store, or demo data if it has none. */
export async function computeDashboard(
  store: Store,
  storeName: string,
): Promise<DashboardData> {
  const points = await getMetrics(store.id);
  if (points.length < 2) return demoDashboard(storeName);

  const last30 = points.slice(-30);
  const latest = points[points.length - 1];
  const prev = points[points.length - 2];

  const revenue30 = last30.reduce((a, p) => a + p.revenue, 0);
  const orders30 = last30.reduce((a, p) => a + p.orders, 0);
  const aov = orders30 > 0 ? revenue30 / orders30 : 0;
  const prevAov = prev.orders > 0 ? prev.revenue / prev.orders : 0;
  const latestConv =
    latest.sessions && latest.sessions > 0 ? (latest.orders / latest.sessions) * 100 : null;
  const prevConv =
    prev.sessions && prev.sessions > 0 ? (prev.orders / prev.sessions) * 100 : null;

  const revDelta = pct(latest.revenue, prev.revenue);
  const ordDelta = pct(latest.orders, prev.orders);
  const aovDelta = pct(aov, prevAov);

  const metrics: DashboardData['metrics'] = [
    { key: 'revenue', label: 'REVENUE · 30D', value: money(revenue30), ...revDelta },
    { key: 'orders', label: 'ORDERS', value: orders30.toLocaleString(), ...ordDelta },
    {
      key: 'conversion',
      label: 'CONVERSION',
      value: latestConv !== null ? `${latestConv.toFixed(1)}%` : '—',
      ...(latestConv !== null && prevConv !== null
        ? pct(latestConv, prevConv)
        : { delta: '—', trend: 'up' as const }),
    },
    { key: 'aov', label: 'AVG ORDER VALUE', value: money(aov), ...aovDelta },
  ];

  const alerts = await getAlerts(store.id, 6);
  const activity: DashboardData['activity'] = alerts.length
    ? alerts.map((a) => ({
        time: new Date(a.createdAt).toISOString().slice(11, 19),
        tag: 'ALERT',
        text: `${a.metric} ${a.deltaPct < 0 ? 'dropped' : 'rose'} ${Math.abs(a.deltaPct)}%`,
        tone: 'warn' as const,
      }))
    : demo.activity;

  const signals = detectDrops(points, store.dropThresholdPct);
  const top = signals.sort((a, b) => Math.abs(b.deltaPct) - Math.abs(a.deltaPct))[0];
  const topAlert = alerts[0];

  const signal: DashboardData['signal'] = top
    ? {
        headline: 'DROP DETECTED',
        metric: top.label,
        delta: `${top.deltaPct}%`,
        chain: ['TRAFFIC', 'PRODUCT PAGE', 'CHECKOUT', 'REVENUE'],
      }
    : demo.signal;

  const insight: DashboardData['insight'] = topAlert?.cause
    ? {
        system: 'REVSENTRY AI',
        status: 'RESOLVED',
        causeLabel: 'LIKELY CAUSE',
        cause: topAlert.cause,
        confidenceLabel: 'CONFIDENCE',
        confidence: `${topAlert.confidence ?? 0}%`,
        actionLabel: 'RECOMMENDED ACTION',
        action: topAlert.action ?? '—',
      }
    : demo.insight;

  const statusLine: DashboardData['statusLine'] = [
    { label: 'STORE STATUS', value: signals.length ? 'ATTENTION' : 'HEALTHY' },
    { label: 'MONITORING', value: 'LIVE · 24/7' },
    { label: 'AI CONFIDENCE', value: topAlert?.confidence ? `${topAlert.confidence}%` : '—' },
    { label: 'ALERTS', value: 'ARMED' },
  ];

  return { live: true, storeName, metrics, activity, signal, insight, statusLine };
}
