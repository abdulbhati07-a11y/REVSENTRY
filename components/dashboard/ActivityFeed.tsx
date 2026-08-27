'use client';

import { ACTIVITY } from '@/lib/constants';
import { cn } from '@/lib/utils';

type ActivityItem = { time: string; tag: string; text: string; tone: 'ok' | 'warn' };

/** Live-feeling operational log. Defaults to demo data; pass `items` for live. */
export function ActivityFeed({
  max = 6,
  compact = false,
  items = ACTIVITY,
}: {
  max?: number;
  compact?: boolean;
  items?: ActivityItem[];
}) {
  return (
    <ul className="flex flex-col">
      {items.slice(0, max).map((row, i) => (
        <li
          key={i}
          className={cn(
            'group flex items-center gap-3 border-b border-bone/[0.05] py-2 transition-colors last:border-b-0 hover:bg-bone/[0.02]',
            compact && 'py-1.5',
          )}
        >
          <span
            className={cn(
              'h-1.5 w-1.5 shrink-0 rounded-full',
              row.tone === 'warn' ? 'bg-ember' : 'bg-bone/30',
            )}
          />
          <span className="tech-label shrink-0 text-[0.55rem] tabular-nums text-bone-mute">
            {row.time}
          </span>
          <span
            className={cn(
              'tech-label shrink-0 text-[0.55rem]',
              row.tone === 'warn' ? 'text-ember-bright' : 'text-bone-soft',
            )}
          >
            {row.tag}
          </span>
          <span className="truncate text-[0.72rem] text-bone-soft group-hover:text-bone">
            {row.text}
          </span>
        </li>
      ))}
    </ul>
  );
}
