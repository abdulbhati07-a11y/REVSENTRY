'use client';

import { useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { EASE } from '@/lib/animations';
import { useIsomorphicLayoutEffect } from '@/hooks/useIsomorphicLayoutEffect';
import { ACTIVITY } from '@/lib/constants';
import { cn } from '@/lib/utils';

if (typeof window !== 'undefined') gsap.registerPlugin(ScrollTrigger);

type ActivityItem = { time: string; tag: string; text: string; tone: 'ok' | 'warn' };

/**
 * Live-feeling operational log. Defaults to demo data; pass `items` for live.
 *
 * `animate` makes the rows arrive one after another, as if the log were filling
 * in — opt-in, because inside the landing page's 3D laptop the feed is part of a
 * still frame and must not move on its own.
 */
export function ActivityFeed({
  max = 6,
  compact = false,
  items = ACTIVITY,
  animate = false,
}: {
  max?: number;
  compact?: boolean;
  items?: ActivityItem[];
  animate?: boolean;
}) {
  const ref = useRef<HTMLUListElement>(null);

  useIsomorphicLayoutEffect(() => {
    const el = ref.current;
    if (!el || !animate) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = gsap.context(() => {
      const rows = el.querySelectorAll('li');
      if (!rows.length) return;
      gsap.fromTo(
        rows,
        { x: 18, opacity: 0 },
        {
          x: 0,
          opacity: 1,
          duration: 0.7,
          ease: EASE.cinematic,
          stagger: 0.075,
          scrollTrigger: { trigger: el, start: 'top 92%' },
        },
      );
    }, el);

    return () => ctx.revert();
  }, [animate, items, max]);

  return (
    <ul ref={ref} className="flex flex-col">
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
              // Only the live surfaces breathe, and only on the rows that matter.
              animate && row.tone === 'warn' && 'animate-ember-pulse',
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
