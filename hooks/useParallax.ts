'use client';

import { useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SCRUB } from '@/lib/animations';
import { useIsomorphicLayoutEffect } from './useIsomorphicLayoutEffect';

if (typeof window !== 'undefined') gsap.registerPlugin(ScrollTrigger);

export interface ParallaxOptions {
  /** Vertical travel across the trigger's range, in px. Negative moves up. */
  y?: number;
  /** Horizontal travel across the range, in px. */
  x?: number;
  /** Scale at the end of the range (1 = no change). */
  scale?: number;
  /** Rotation at the end of the range, in degrees. */
  rotate?: number;
  /** Opacity at the end of the range. */
  opacity?: number;
  /** ScrollTrigger start / end. Defaults span the element plus a viewport. */
  start?: string;
  end?: string;
  /** Scrub weight — higher lags further behind the scroll. */
  scrub?: number | boolean;
  disabled?: boolean;
}

/**
 * Scroll-linked depth movement. Layers given different `y` values separate into
 * foreground and background planes as the page moves, which is what gives the
 * landing page its sense of a camera rather than a scrollbar.
 *
 * Scrubbed against the same Lenis-driven ScrollTrigger position as everything
 * else, so nothing desyncs. No-ops under reduced motion and on coarse pointers,
 * where parallax mostly costs battery.
 */
export function useParallax<T extends HTMLElement = HTMLDivElement>(
  opts: ParallaxOptions = {},
) {
  const ref = useRef<T>(null);
  const {
    y = 0,
    x = 0,
    scale,
    rotate,
    opacity,
    start = 'top bottom',
    end = 'bottom top',
    scrub = SCRUB,
    disabled = false,
  } = opts;

  useIsomorphicLayoutEffect(() => {
    const el = ref.current;
    if (!el || disabled) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (window.matchMedia('(pointer: coarse)').matches) return;

    const ctx = gsap.context(() => {
      const to: gsap.TweenVars = { ease: 'none' };
      if (y) to.y = y;
      if (x) to.x = x;
      if (scale !== undefined) to.scale = scale;
      if (rotate !== undefined) to.rotate = rotate;
      if (opacity !== undefined) to.opacity = opacity;

      gsap.fromTo(
        el,
        { y: 0, x: 0 },
        {
          ...to,
          scrollTrigger: { trigger: el, start, end, scrub },
        },
      );
    }, el);

    return () => ctx.revert();
  }, [y, x, scale, rotate, opacity, start, end, scrub, disabled]);

  return ref;
}
