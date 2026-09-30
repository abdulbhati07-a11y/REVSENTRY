/**
 * Aggregates stored metric points into the exact shape the dashboard UI props
 * expect (mirrors lib/constants).
 *
 * A store's dashboard is built only from that store's own ingested points. When
 * there is nothing to show it renders an explicit empty state (`emptyDashboard`)
 * rather than borrowing the demo constants — the screen must never present
 * invented numbers as if they were the merchant's performance. The demo
 * constants remain, but solely for the public landing-page preview, where there
 * is no store and the visitor is being shown what the product looks like.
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
  /** A Shopify store is linked to the viewing account. */
  connected: boolean;
  /** That store has at least one day of ingested metrics. */
  hasData: boolean;
  /** Every figure below is the store's real data rather than a placeholder. */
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
  /** Per-day revenue, oldest first — the only thing the chart may plot. */
  series: number[];
}

const demo: DashboardData = {
  connected: false,
  hasData: false,
  live: false,
  storeName: 'Demo Store',
  metrics: DEMO_METRICS.map((m) => ({ ...m })),
  activity: DEMO_ACTIVITY.map((a) => ({ ...a })),
  signal: { ...DEMO_SIGNAL, chain: [...DEMO_SIGNAL.chain] },
  insight: { ...DEMO_INSIGHT },
  statusLine: DEMO_STATUS.map((s) => ({ ...s })),
  series: [],
};

export function demoDashboard(storeName?: string): DashboardData {
  return storeName ? { ...demo, storeName } : demo;
}

/**
 * A store with nothing ingested yet — either because none is linked
 * (`connected: false`) or because the linked store has no orders in the window.
 * Every value here is an explicit placeholder, never an invented figure.
 */
export function emptyDashboard(storeName: string, connected = true): DashboardData {
  return {
    connected,
    hasData: false,
    live: false,
    storeName,
    metrics: [
      { key: 'revenue', label: 'REVENUE · 30D', value: '—', delta: '—', trend: 'up' },
      { key: 'orders', label: 'ORDERS', value: '—', delta: '—', trend: 'up' },
      { key: 'conversion', label: 'CONVERSION', value: '—', delta: '—', trend: 'up' },
      { key: 'aov', label: 'AVG ORDER VALUE', value: '—', delta: '—', trend: 'up' },
    ],
    activity: [],
    signal: {
      headline: 'NO DROP DETECTED',
      metric: '—',
      delta: '—',
      chain: ['TRAFFIC', 'PRODUCT PAGE', 'CHECKOUT', 'REVENUE'],
    },
    insight: {
      system: 'REVSENTRY AI',
      status: connected ? 'AWAITING DATA' : 'NOT CONNECTED',
      causeLabel: 'LIKELY CAUSE',
      cause: connected
        ? 'No orders have been ingested yet, so there is no baseline to compare against. REVSENTRY needs a few days of history before it can tell a real drop from ordinary variance.'
        : 'No Shopify store is linked to this account yet.',
      confidenceLabel: 'CONFIDENCE',
      confidence: '—',
      actionLabel: 'RECOMMENDED ACTION',
      action: connected
        ? 'Detection arms itself automatically once orders start flowing through the store.'
        : 'Connect a store from the card above to begin monitoring.',
    },
    statusLine: [
      { label: 'STORE STATUS', value: connected ? 'AWAITING DATA' : 'NOT CONNECTED' },
      { label: 'MONITORING', value: connected ? 'LIVE · 24/7' : 'IDLE' },
      { label: 'AI CONFIDENCE', value: '—' },
      { label: 'ALERTS', value: 'ARMED' },
    ],
    series: [],
  };
}

function money(n: number): string {
  if (n >= 1000) return `$${(n / 1000).toFixed(1)}K`;
  return `$${n.toFixed(2)}`;
}

/**
 * Percentage change, or an explicit em-dash when there is no baseline to compare
 * against. A missing previous day is not a 0% change — reporting it as one would
 * read as "flat" when the truth is "unknown".
 */
function pct(current: number, baseline: number | null): { delta: string; trend: 'up' | 'down' } {
  if (baseline === null || baseline === 0) return { delta: '—', trend: 'up' };
  const d = ((current - baseline) / baseline) * 100;
  return { delta: `${d >= 0 ? '+' : ''}${d.toFixed(1)}%`, trend: d >= 0 ? 'up' : 'down' };
}

/**
 * Build the dashboard from the store's own ingested metrics. There is no demo
 * branch: a store without history renders `emptyDashboard` instead, so this
 * screen can never be mistaken for real performance.
 */
export async function computeDashboard(
  store: Store,
  storeName: string,
): Promise<DashboardData> {
  const points = await getMetrics(store.id);
  if (!points.length) return emptyDashboard(storeName);

  const last30 = points.slice(-30);
  const latest = points[points.length - 1];
  // A single ingested day has no yesterday. Deltas become em-dashes rather than
  // comparing a day against itself, which would always report a flat 0%.
  const prev = points.length > 1 ? points[points.length - 2] : null;

  const revenue30 = last30.reduce((a, p) => a + p.revenue, 0);
  const orders30 = last30.reduce((a, p) => a + p.orders, 0);
  const aov = orders30 > 0 ? revenue30 / orders30 : 0;
  const prevAov = prev && prev.orders > 0 ? prev.revenue / prev.orders : null;
  const latestConv =
    latest.sessions && latest.sessions > 0 ? (latest.orders / latest.sessions) * 100 : null;
  const prevConv =
    prev && prev.sessions && prev.sessions > 0 ? (prev.orders / prev.sessions) * 100 : null;

  const revDelta = pct(latest.revenue, prev?.revenue ?? null);
  const ordDelta = pct(latest.orders, prev?.orders ?? null);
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
    : [];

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
    : {
        headline: 'NO DROP DETECTED',
        metric: '—',
        delta: '—',
        chain: ['TRAFFIC', 'PRODUCT PAGE', 'CHECKOUT', 'REVENUE'],
      };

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
    : {
        system: 'REVSENTRY AI',
        status: 'MONITORING',
        causeLabel: 'LIKELY CAUSE',
        cause: 'No drop has been detected in the current window, so there is nothing to analyse yet.',
        confidenceLabel: 'CONFIDENCE',
        confidence: '—',
        actionLabel: 'RECOMMENDED ACTION',
        action:
          'Nothing to do — REVSENTRY is watching. You will be alerted the moment a metric breaks its baseline.',
      };

  const statusLine: DashboardData['statusLine'] = [
    { label: 'STORE STATUS', value: signals.length ? 'ATTENTION' : 'HEALTHY' },
    { label: 'MONITORING', value: 'LIVE · 24/7' },
    { label: 'AI CONFIDENCE', value: topAlert?.confidence ? `${topAlert.confidence}%` : '—' },
    { label: 'ALERTS', value: 'ARMED' },
  ];

  return {
    connected: true,
    hasData: true,
    live: true,
    storeName,
    metrics,
    activity,
    signal,
    insight,
    statusLine,
    // The chart plots this and nothing else.
    series: last30.map((p) => p.revenue),
  };
}
