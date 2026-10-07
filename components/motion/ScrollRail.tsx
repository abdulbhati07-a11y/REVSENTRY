'use client';

import { useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SCRUB } from '@/lib/animations';
import { useIsomorphicLayoutEffect } from '@/hooks/useIsomorphicLayoutEffect';
import { cn } from '@/lib/utils';

if (typeof window !== 'undefined') gsap.registerPlugin(ScrollTrigger);

/**
 * A vertical ember hairline that draws itself downward as its section scrolls
 * past — the landing page's `ember-line` motif turned into a reading spine for
 * the inner pages.
 *
 * The line rests fully drawn in CSS (`scaleY(1)`), so with no script it is just
 * a static hairline; the scrub collapses it and lets the scroll redraw it.
 */
export function ScrollRail({
  className,
  /** Where along the line the ember node sits while idle. */
  node = true,
}: {
  className?: string;
  node?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useIsomorphicLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const line = el.querySelector('[data-rail-line]');
    const dot = el.querySelector('[data-rail-node]');
    if (!line) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        line,
        { scaleY: 0 },
        {
          scaleY: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: el,
            start: 'top 85%',
            end: 'bottom 55%',
            scrub: SCRUB,
          },
        },
      );

      if (dot) {
        gsap.fromTo(
          dot,
          { top: '0%' },
          {
            top: '100%',
            ease: 'none',
            scrollTrigger: {
              trigger: el,
              start: 'top 85%',
              end: 'bottom 55%',
              scrub: SCRUB,
            },
          },
        );
      }
    }, el);

    return () => ctx.revert();
  }, []);

  return (
    // No `position` here: callers pass `absolute` to hang the rail in the
    // gutter, and `cn` is a plain join (no tailwind-merge), so a base
    // `relative` would out-order and defeat that `absolute`. The rail is a
    // positioned element via the caller's class, which is all the node needs.
    <div ref={ref} className={cn('pointer-events-none w-px', className)} aria-hidden>
      <div
        data-rail-line
        className="h-full w-px origin-top bg-gradient-to-b from-ember/60 via-ember/20 to-transparent"
      />
      {node && (
        <span
          data-rail-node
          className="absolute -left-[3px] top-0 h-[7px] w-[7px] rounded-full bg-ember shadow-[0_0_12px_rgb(var(--ember-rgb)_/_0.9)]"
        />
      )}
    </div>
  );
}
