'use client';

import { Fragment, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { EASE } from '@/lib/animations';
import { useIsomorphicLayoutEffect } from '@/hooks/useIsomorphicLayoutEffect';
import { cn } from '@/lib/utils';

if (typeof window !== 'undefined') gsap.registerPlugin(ScrollTrigger);

interface SplitTextProps {
  /** Use `\n` for a hard line break. */
  text: string;
  /** Granularity of the stagger. `char` is for short, hero-scale lines only. */
  by?: 'word' | 'char' | 'line';
  className?: string;
  /** Seconds between units. */
  stagger?: number;
  delay?: number;
  start?: string;
  /** Play on mount rather than on scroll — for above-the-fold headings. */
  immediate?: boolean;
  /**
   * Fall in from above and bounce to a stop, rather than rising from below.
   * Both directions park the unit outside the mask and settle it at 0, so the
   * resting heading is identical either way — only the approach changes.
   * Reserved for a page's main heading, where the extra weight is earned.
   */
  drop?: boolean;
}

/**
 * Masked typographic reveal: each unit rises out from behind a clipped box.
 *
 * This is the landing hero's signature move, rebuilt as a standalone component
 * so inner pages can use it without touching `useWordReveal` or the
 * `.reveal-word` classes the landing timelines are bound to.
 *
 * The units render at their resting position in CSS; the raised start state is
 * applied by script before the first paint, so a scriptless render is a plain,
 * fully legible heading.
 */
export function SplitText({
  text,
  by = 'word',
  className,
  stagger,
  delay = 0,
  start = 'top 84%',
  immediate = false,
  drop = false,
}: SplitTextProps) {
  const ref = useRef<HTMLSpanElement>(null);

  useIsomorphicLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = gsap.context(() => {
      const units = el.querySelectorAll('.split-inner');
      if (!units.length) return;
      // `drop` parks the unit above the mask and lets it fall; the default
      // parks it below and lets it rise. Either way it settles at 0.
      gsap.set(units, { yPercent: drop ? -115 : 115 });
      gsap.to(units, {
        yPercent: 0,
        duration: 1.1,
        ease: drop ? EASE.drop : EASE.expo,
        delay,
        stagger: stagger ?? (by === 'char' ? 0.028 : by === 'line' ? 0.12 : 0.065),
        ...(immediate ? {} : { scrollTrigger: { trigger: el, start } }),
      });
    }, el);

    return () => ctx.revert();
  }, [by, stagger, delay, start, immediate, drop, text]);

  const lines = text.split('\n');

  return (
    <span ref={ref} className={cn('split-text', className)}>
      {lines.map((line, li) => (
        <Fragment key={li}>
          {li > 0 && <br />}
          {by === 'line' ? (
            <span className="split-mask">
              <span className="split-inner">{line}</span>
            </span>
          ) : (
            line.split(' ').map((word, wi, arr) => (
              <Fragment key={wi}>
                {by === 'char' ? (
                  <span className="split-word">
                    {Array.from(word).map((ch, ci) => (
                      <span key={ci} className="split-mask">
                        <span className="split-inner">{ch}</span>
                      </span>
                    ))}
                  </span>
                ) : (
                  <span className="split-mask">
                    <span className="split-inner">{word}</span>
                  </span>
                )}
                {wi < arr.length - 1 ? ' ' : ''}
              </Fragment>
            ))
          )}
        </Fragment>
      ))}
    </span>
  );
}
