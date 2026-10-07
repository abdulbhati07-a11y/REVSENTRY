'use client';

import { useState } from 'react';
import { METRICS, DASHBOARD_NAV, STATUS_LINE, BRAND } from '@/lib/constants';
import { Metric } from './Metric';
import { SignalGraph } from './SignalGraph';
import { ActivityFeed } from './ActivityFeed';
import { cn } from '@/lib/utils';
import { Activity, Cpu, GitBranch, Layers, Zap } from 'lucide-react';
import { CinematicKPIs } from '@/components/motion/CinematicKPIs';

const NAV_ICONS = [Layers, Activity, Cpu, Zap, GitBranch];

/**
 * Per-tab view config for the interactive /app dashboard, indexed 1:1 with
 * DASHBOARD_NAV. Only read when `interactive` is set — non-interactive callers
 * (the landing SYSTEM section, the 3D still frame) keep the original Overview
 * snapshot, so nothing about those surfaces changes.
 */
const VIEWS = [
  { eyebrow: 'OVERVIEW', title: 'Revenue Intelligence', chartLabel: 'REVENUE VELOCITY · 30D', chartDelta: '-8.4%', seed: 11, dip: true, emphasis: 'revenue' },
  { eyebrow: 'REVENUE', title: 'Revenue Performance', chartLabel: 'GROSS REVENUE · 30D', chartDelta: '+6.4%', seed: 23, dip: false, emphasis: 'revenue' },
  { eyebrow: 'CONVERSION', title: 'Conversion Funnel', chartLabel: 'CHECKOUT CONVERSION · 30D', chartDelta: '-0.4%', seed: 41, dip: true, emphasis: 'conversion' },
  { eyebrow: 'REFUNDS', title: 'Refund Monitor', chartLabel: 'REFUND RATE · 30D', chartDelta: '+1.2%', seed: 7, dip: false, emphasis: null },
  { eyebrow: 'ALERTS', title: 'Alert Center', chartLabel: 'ALERT VOLUME · 30D', chartDelta: '4 ACTIVE', seed: 29, dip: true, emphasis: null },
] as const;

type KpiMetric = { key: string; label: string; value: string; delta: string; trend: 'up' | 'down' };
type StatusItem = { label: string; value: string };
type ActivityItem = { time: string; tag: string; text: string; tone: 'ok' | 'warn' };

/**
 * The full REVSENTRY product dashboard. `screen` mode renders a denser variant
 * sized to sit on the 3D laptop screen; default renders the spacious version
 * used in the SYSTEM section. Metrics/status/activity default to the demo
 * constants but can be overridden with live data (see /app).
 *
 * `animate` turns on the product-UI micro-motion (counting KPIs, the chart
 * drawing itself, the feed filling in). It is off by default because this same
 * component is the still image on the landing page's 3D laptop screen — /app
 * opts in.
 */
export function Dashboard({
  screen = false,
  metrics = METRICS,
  statusLine = STATUS_LINE,
  activity,
  brandName = BRAND.name,
  animate = false,
  interactive = false,
  cinematicKPIs = false,
  series,
  chartLabel,
  chartDelta,
}: {
  screen?: boolean;
  metrics?: KpiMetric[];
  statusLine?: StatusItem[];
  activity?: ActivityItem[];
  brandName?: string;
  animate?: boolean;
  /**
   * Turn the sidebar nav into working tabs that switch the heading, chart and
   * KPI focus. Opt-in and used only on /app — every other caller renders the
   * static Overview snapshot exactly as before.
   */
  interactive?: boolean;
  /**
   * Triggers the cinematic KPI reveal moment on scroll.
   */
  cinematicKPIs?: boolean;
  /**
   * The store's real series to plot, oldest first. When supplied the chart is
   * this data rather than the seeded illustration, and `chartLabel`/`chartDelta`
   * describe it. Omitted by the landing page, which keeps its product shot.
   */
  series?: number[];
  chartLabel?: string;
  chartDelta?: string;
}) {
  const [tab, setTab] = useState(0);
  const view = interactive ? VIEWS[tab] : null;
  /**
   * A `series` prop means the caller has real data to plot — including the case
   * where the real answer is "none yet" (`[]`). Only in that mode does the chart
   * refuse to fall back to the seeded illustration, which would otherwise draw a
   * convincing curve for a store that has never had an order.
   */
  const hasSeries = series !== undefined;

  return (
    <div
      className={cn(
        'flex h-full w-full overflow-hidden bg-ink-800 text-bone',
        screen ? 'rounded-[6px]' : 'rounded-xl border border-bone/[0.06]',
      )}
    >
      {/* Sidebar */}
      <aside
        className={cn(
          'hidden shrink-0 flex-col justify-between border-r border-bone/[0.06] bg-ink-900/60',
          screen ? 'sm:flex w-[110px] p-3' : 'md:flex w-[180px] p-5',
        )}
      >
        <div>
          <div className="mb-8 flex items-center gap-2">
            <span className="h-2 w-2 rounded-sm bg-ember" style={{ boxShadow: '0 0 10px rgb(var(--ember-rgb))' }} />
            <span className="display text-xs tracking-wider2">{brandName}</span>
          </div>
          <nav className="flex flex-col gap-1">
            {DASHBOARD_NAV.map((item, i) => {
              const Icon = NAV_ICONS[i];
              const active = interactive ? tab === i : i === 0;
              const cls = cn(
                'flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[0.72rem] transition-colors',
                active ? 'bg-ember/[0.08] text-bone' : 'text-bone-soft hover:text-bone',
              );
              const body = (
                <>
                  <Icon size={13} className={active ? 'text-ember-bright' : 'text-bone-mute'} />
                  {!screen && item}
                  {active && <span className="ml-auto h-1 w-1 rounded-full bg-ember" />}
                </>
              );
              // Interactive only on /app; the landing SYSTEM section and the 3D
              // still frame keep the original non-clickable spans untouched.
              return interactive ? (
                <button
                  key={item}
                  type="button"
                  onClick={() => setTab(i)}
                  aria-current={active ? 'page' : undefined}
                  data-cursor="expand"
                  className={cn(cls, 'w-full text-left')}
                >
                  {body}
                </button>
              ) : (
                <span key={item} className={cls}>
                  {body}
                </span>
              );
            })}
          </nav>
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="tech-label text-[0.5rem] text-bone-mute">SYSTEM STATUS</span>
          <span className="tech-label flex items-center gap-1.5 text-[0.55rem] text-bone">
            <span className="h-1.5 w-1.5 rounded-full bg-ember animate-blink" />
            OPERATIONAL
          </span>
        </div>
      </aside>

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <div className="flex items-center justify-between border-b border-bone/[0.06] px-4 py-3">
          <div className="flex flex-col">
            <span className="tech-label text-[0.55rem] text-bone-mute">
              {view ? view.eyebrow : 'OVERVIEW'}
            </span>
            <span className="display text-sm tracking-wide text-bone">
              {view ? view.title : 'Revenue Intelligence'}
            </span>
          </div>
          <div className="hidden items-center gap-4 sm:flex">
            {statusLine.slice(1, 3).map((s) => (
              <div key={s.label} className="flex flex-col items-end">
                <span className="tech-label text-[0.5rem] text-bone-mute">{s.label}</span>
                <span className="text-[0.7rem] text-ember-bright">{s.value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Body */}
        <div className="flex min-h-0 flex-1 flex-col gap-3 p-4">
          {/* KPI row */}
          <CinematicKPIs enabled={cinematicKPIs} className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            {metrics.map(({ key, ...m }) => (
              <Metric
                key={key}
                {...m}
                compact={screen}
                animateValue={animate}
                highlight={view?.emphasis === key}
              />
            ))}
          </CinematicKPIs>

          {/* Chart + feed */}
          <div className="grid min-h-0 flex-1 grid-cols-1 gap-2.5 lg:grid-cols-3">
            <div className="col-span-1 flex flex-col rounded-md border border-bone/[0.06] bg-bone/[0.015] p-4 lg:col-span-2">
              <div className="mb-2 flex items-center justify-between">
                <span className="tech-label text-bone-soft">
                  {chartLabel ??
                    (hasSeries ? 'NET REVENUE · 30D' : view ? view.chartLabel : 'REVENUE VELOCITY · 30D')}
                </span>
                <span className="text-[0.65rem] text-ember-bright">
                  {chartDelta ?? (hasSeries ? '—' : view ? view.chartDelta : '-8.4%')}
                </span>
              </div>
              <div className="min-h-[90px] flex-1">
                {hasSeries && series.length === 0 ? (
                  <div className="flex h-full items-center justify-center rounded border border-dashed border-bone/10">
                    <span className="tech-label text-[0.55rem] text-bone-mute">
                      NO DATA YET · WAITING FOR THE FIRST ORDER
                    </span>
                  </div>
                ) : (
                  <SignalGraph
                    key={hasSeries ? 'live' : view ? view.seed : 11}
                    seed={view ? view.seed : 11}
                    dip={hasSeries ? false : view ? view.dip : true}
                    values={series}
                    animate={animate}
                  />
                )}
              </div>
            </div>
            <div className="flex flex-col rounded-md border border-bone/[0.06] bg-bone/[0.015] p-4">
              <span className="tech-label mb-2 text-bone-soft">ACTIVITY</span>
              <ActivityFeed max={screen ? 4 : 5} items={activity} compact animate={animate} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
