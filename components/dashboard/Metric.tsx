'use client';

import { CountUp } from '@/components/motion/CountUp';
import { cn } from '@/lib/utils';

interface MetricProps {
  label: string;
  value: string;
  delta?: string;
  trend?: 'up' | 'down';
  compact?: boolean;
  /**
   * Count the figure up when the tile scrolls in, and breathe the status dot.
   * Off by default: the landing SYSTEM section and the 3D laptop screen render
   * these tiles as a still product shot and must stay that way.
   */
  animateValue?: boolean;
  /** Ring the tile when its metric is the focus of the active dashboard tab. */
  highlight?: boolean;
}

/** A single KPI tile. Value dominates; label + delta are technical microcopy. */
export function Metric({
  label,
  value,
  delta,
  trend = 'up',
  compact = false,
  animateValue = false,
  highlight = false,
}: MetricProps) {
  return (
    <div
      className={cn(
        'group relative flex flex-col justify-between rounded-md border border-bone/[0.06] bg-bone/[0.015] transition-colors duration-300 hover:border-ember/25',
        compact ? 'p-3' : 'p-4 sm:p-5',
        highlight && 'border-ember/40 bg-ember/[0.05]',
      )}
    >
      <span
        className={cn(
          'absolute right-3 top-3 h-1 w-1 rounded-full bg-ember/40 transition-colors group-hover:bg-ember',
          animateValue && 'animate-ember-pulse',
        )}
      />
      <span className="tech-label text-bone-mute">{label}</span>
      <div className="mt-3 flex items-end gap-2">
        <span
          className={cn(
            'display tabular-nums leading-none text-bone',
            compact ? 'text-xl' : 'text-2xl sm:text-3xl',
          )}
        >
          {animateValue ? <CountUp value={value} /> : value}
        </span>
        {delta && (
          <span
            className={cn(
              'mb-0.5 text-[0.6875rem] font-medium tabular-nums',
              trend === 'up' ? 'text-ember-bright' : 'text-bone-soft',
            )}
          >
            {delta !== '—' && (trend === 'up' ? '▲ ' : '▼ ')}{delta}
          </span>
        )}
      </div>
    </div>
  );
}
