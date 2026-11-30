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
import { dayKey, shiftDay } from './dates';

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
  lastSyncedAt?: string;
  syncError?: string;
  currency?: string;
  shopDomain?: string;
  charts?: { revenue: number[]; conversion: number[]; refunds: number[] };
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

function money(n: number, currency?: string): string {
  return currency ? new Intl.NumberFormat('en', { style: 'currency', currency, currencyDisplay: 'code', notation: 'compact', maximumFractionDigits: 2 }).format(n) : '—';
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
  const today = dayKey(new Date(), store.timeZone);
  const points = (await getMetrics(store.id)).filter((p) => p.date < today);
  const metadata = { lastSyncedAt: store.lastSyncedAt, syncError: store.syncError, currency: store.currency, shopDomain: store.shopDomain };
  if (!points.length) return { ...emptyDashboard(storeName, Boolean(store.accessToken)), ...metadata };

  const first = shiftDay(today, -30);
  const last30 = points.filter((p) => p.date >= first);
  const previous30 = points.filter((p) => p.date >= shiftDay(first, -30) && p.date < first);
  const latest = points[points.length - 1];
  // A single ingested day has no yesterday. Deltas become em-dashes rather than
  // comparing a day against itself, which would always report a flat 0%.
  const prev = points.length > 1 ? points[points.length - 2] : null;

  const revenue30 = last30.reduce((a, p) => a + p.revenue, 0);
  const orders30 = last30.reduce((a, p) => a + p.orders, 0);
  const aov = orders30 > 0 ? revenue30 / orders30 : 0;
  const prevOrders = previous30.reduce((a, p) => a + p.orders, 0);
  const prevRevenue = previous30.reduce((a, p) => a + p.revenue, 0);
  const prevAov = previous30.length === 30 && prevOrders > 0 ? prevRevenue / prevOrders : null;
  const latestConv =
    latest.sessions && latest.sessions > 0 ? latest.conversionRate ?? null : null;
  const prevConv =
    prev && prev.sessions && prev.sessions > 0 ? prev.conversionRate ?? null : null;

  const revDelta = pct(revenue30, previous30.length === 30 && last30.length === 30 ? prevRevenue : null);
  const ordDelta = pct(orders30, previous30.length === 30 && last30.length === 30 ? prevOrders : null);
  const aovDelta = pct(aov, prevAov);

  const metrics: DashboardData['metrics'] = [
    { key: 'revenue', label: 'NET ORDER VALUE · 30D', value: money(revenue30, store.currency), ...revDelta },
    { key: 'orders', label: 'PAID ORDERS · 30D', value: orders30.toLocaleString(), ...ordDelta },
    {
      key: 'conversion',
      label: 'GA4 PURCHASE RATE · 1D',
      value: latestConv !== null ? `${latestConv.toFixed(1)}%` : '—',
      ...(latestConv !== null && prevConv !== null
        ? pct(latestConv, prevConv)
        : { delta: '—', trend: 'up' as const }),
    },
    { key: 'aov', label: 'NET VALUE / ORDER · 30D', value: money(aov, store.currency), ...aovDelta },
    { key: 'adSpend', label: 'META AD SPEND · 30D', value: last30.length === 30 && last30.every((p) => p.adSpend !== undefined) ? money(last30.reduce((sum, p) => sum + (p.adSpend ?? 0), 0), store.currency) : '—', delta: '—', trend: 'up' },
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

  const signals = store.syncError || !store.accessToken ? [] : detectDrops(points, store.dropThresholdPct, { timeZone: store.timeZone, requireFresh: true });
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
        system: topAlert.analysisSource === 'ai' ? 'AI SUGGESTION' : 'RULE-BASED OBSERVATION',
        status: 'UNVERIFIED',
        causeLabel: 'OBSERVATION · CAUSE UNVERIFIED',
        cause: topAlert.cause,
        confidenceLabel: 'CONFIDENCE',
        confidence: 'Not calibrated',
        actionLabel: 'RECOMMENDED ACTION',
        action: topAlert.action ?? '—',
      }
    : {
        system: 'REVSENTRY AI',
        status: 'MONITORING',
        causeLabel: 'LIKELY CAUSE',
        cause: store.syncError ? 'The latest sync failed. Historical readings cannot establish current store health.' : 'No current alert explanation is available. Missing metrics are not evidence that the store is healthy.',
        confidenceLabel: 'CONFIDENCE',
        confidence: '—',
        actionLabel: 'RECOMMENDED ACTION',
        action:
          'Check the last successful sync and metric coverage. Detection compares completed reporting days.',
      };

  const fresh = Boolean(store.accessToken && store.lastSyncedAt && !store.syncError && Date.now() - Date.parse(store.lastSyncedAt) < 26 * 3600_000 && latest.date === shiftDay(today, -1));
  const statusLine: DashboardData['statusLine'] = [
    { label: 'STORE STATUS', value: !fresh ? 'SYNC REQUIRED' : signals.length ? 'ATTENTION' : 'NO DAILY DROP' },
    { label: 'MONITORING', value: 'COMPLETE DAYS ONLY' },
    { label: 'ANALYSIS', value: 'CAUSE UNVERIFIED' },
    { label: 'DATA', value: fresh ? 'RECENT SYNC' : 'STALE / UNVERIFIED' },
  ];

  return {
    connected: Boolean(store.accessToken),
    hasData: true,
    live: fresh,
    storeName,
    metrics,
    activity,
    signal,
    insight,
    statusLine,
    // The chart plots this and nothing else.
    series: last30.map((p) => p.revenue),
    charts: { revenue: last30.map((p) => p.revenue), conversion: last30.every((p) => p.conversionRate !== undefined) ? last30.map((p) => p.conversionRate!) : [], refunds: last30.map((p) => p.refundAmount) },
    ...metadata,
  };
}
