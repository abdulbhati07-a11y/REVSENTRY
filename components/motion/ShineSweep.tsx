'use client';

import { useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useIsomorphicLayoutEffect } from '@/hooks/useIsomorphicLayoutEffect';
import { cn } from '@/lib/utils';

if (typeof window !== 'undefined') gsap.registerPlugin(ScrollTrigger);

interface ShineSweepProps {
  /**
   * `'scroll'` — for a card in normal document flow. The band is scrubbed
   * against the card's own journey through the viewport.
   *
   * `'progress'` — for a card inside a pinned section. Those cards do not
   * travel, so a scrub over their (stationary) rect would resolve to a single
   * constant value; they ride the section's `--progress` instead.
   */
  mode?: 'scroll' | 'progress';
  /**
   * `'progress'` mode only: where in the pin this card's band crosses, as a
   * fraction. Stagger a row of them so the light runs along it rather than
   * landing all at once.
   */
  phase?: number;
  className?: string;
}

/**
 * A band of light that sweeps across its parent card on scroll.
 *
 * Renders an inert, `aria-hidden`, `pointer-events: none` overlay and nothing
 * else — all of its behaviour lives in the CSS (`.shine-sweep` in globals.css),
 * which is also why the resting state is "parked off the left edge" rather than
 * "hidden": the card looks exactly as it does today if this never mounts, or if
 * the script never runs. Under reduced motion nothing is bound at all.
 */
export function ShineSweep({ mode = 'scroll', phase, className }: ShineSweepProps) {
  const ref = useRef<HTMLSpanElement>(null);

  useIsomorphicLayoutEffect(() => {
    const el = ref.current;
    if (!el || mode !== 'scroll') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const card = el.parentElement;
    if (!card) return;

    // A plain object rather than the element: GSAP interpolates numbers far more
    // dependably than it does a custom property, and we only need the value to
    // hand it to CSS each frame.
    const state = { p: 0 };

    const ctx = gsap.context(() => {
      gsap.to(state, {
        p: 1,
        ease: 'none',
        scrollTrigger: {
          trigger: card,
          // Opens as the card's top edge clears the fold and closes just before
          // it leaves the top, so the band crosses while the card is genuinely
          // on screen rather than off one end of it.
          start: 'top bottom',
          end: 'bottom 15%',
          scrub: 0.6,
        },
        onUpdate: () => el.style.setProperty('--shine', state.p.toFixed(4)),
      });
    }, el);

    return () => {
      ctx.revert();
      // `revert()` does not clean up a property we set by hand.
      el.style.removeProperty('--shine');
    };
  }, [mode]);

  return (
    <span
      ref={ref}
      aria-hidden
      className={cn('shine-sweep', mode === 'progress' && 'shine-sweep-progress', className)}
      style={
        phase === undefined
          ? undefined
          : ({ '--shine-phase': String(phase) } as React.CSSProperties)
      }
    />
  );
}
