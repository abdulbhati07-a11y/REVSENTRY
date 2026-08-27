'use client';

import { METRICS, DASHBOARD_NAV, STATUS_LINE, BRAND } from '@/lib/constants';
import { Metric } from './Metric';
import { SignalGraph } from './SignalGraph';
import { ActivityFeed } from './ActivityFeed';
import { cn } from '@/lib/utils';
import { Activity, Cpu, GitBranch, Layers, Zap } from 'lucide-react';

const NAV_ICONS = [Layers, Activity, Cpu, Zap, GitBranch];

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
}: {
  screen?: boolean;
  metrics?: KpiMetric[];
  statusLine?: StatusItem[];
  activity?: ActivityItem[];
  brandName?: string;
  animate?: boolean;
}) {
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
            <span className="h-2 w-2 rounded-sm bg-ember" style={{ boxShadow: '0 0 10px #FF6A00' }} />
            <span className="display text-xs tracking-wider2">{brandName}</span>
          </div>
          <nav className="flex flex-col gap-1">
            {DASHBOARD_NAV.map((item, i) => {
              const Icon = NAV_ICONS[i];
              const active = i === 0;
              return (
                <span
                  key={item}
                  className={cn(
                    'flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[0.72rem] transition-colors',
                    active
                      ? 'bg-ember/[0.08] text-bone'
                      : 'text-bone-soft hover:text-bone',
                  )}
                >
                  <Icon size={13} className={active ? 'text-ember-bright' : 'text-bone-mute'} />
                  {!screen && item}
                  {active && (
                    <span className="ml-auto h-1 w-1 rounded-full bg-ember" />
                  )}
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
            <span className="tech-label text-[0.55rem] text-bone-mute">OVERVIEW</span>
            <span className="display text-sm tracking-wide text-bone">Revenue Intelligence</span>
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
          <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            {metrics.map(({ key, ...m }) => (
              <Metric key={key} {...m} compact={screen} animateValue={animate} />
            ))}
          </div>

          {/* Chart + feed */}
          <div className="grid min-h-0 flex-1 grid-cols-1 gap-2.5 lg:grid-cols-3">
            <div className="col-span-1 flex flex-col rounded-md border border-bone/[0.06] bg-bone/[0.015] p-4 lg:col-span-2">
              <div className="mb-2 flex items-center justify-between">
                <span className="tech-label text-bone-soft">REVENUE VELOCITY · 30D</span>
                <span className="text-[0.65rem] text-ember-bright">-8.4%</span>
              </div>
              <div className="min-h-[90px] flex-1">
                <SignalGraph seed={11} animate={animate} />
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
