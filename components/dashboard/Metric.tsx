'use client';

import { cn } from '@/lib/utils';

interface MetricProps {
  label: string;
  value: string;
  delta?: string;
  trend?: 'up' | 'down';
  compact?: boolean;
}

/** A single KPI tile. Value dominates; label + delta are technical microcopy. */
export function Metric({ label, value, delta, trend = 'up', compact = false }: MetricProps) {
  return (
    <div
      className={cn(
        'group relative flex flex-col justify-between rounded-md border border-bone/[0.06] bg-bone/[0.015] transition-colors duration-300 hover:border-ember/25',
        compact ? 'p-3' : 'p-4 sm:p-5',
      )}
    >
      <span className="absolute right-3 top-3 h-1 w-1 rounded-full bg-ember/40 transition-colors group-hover:bg-ember" />
      <span className="tech-label text-[0.6rem] text-bone-mute">{label}</span>
      <div className="mt-3 flex items-end gap-2">
        <span
          className={cn(
            'display tabular-nums leading-none text-bone',
            compact ? 'text-xl' : 'text-2xl sm:text-3xl',
          )}
        >
          {value}
        </span>
        {delta && (
          <span
            className={cn(
              'mb-0.5 text-[0.6rem] font-medium tabular-nums',
              trend === 'up' ? 'text-ember-bright' : 'text-bone-soft',
            )}
          >
            {trend === 'up' ? '▲' : '▼'} {delta}
          </span>
        )}
      </div>
    </div>
  );
}
