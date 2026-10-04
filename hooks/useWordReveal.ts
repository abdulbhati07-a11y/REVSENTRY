'use client';

import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

/**
 * Reveals `.reveal-word-inner` spans (rising into view behind a mask) when the
 * container scrolls into view. Safe under reduced-motion (elements just show).
 * Returns a ref to attach to the wrapping element.
 */
export function useWordReveal<T extends HTMLElement = HTMLDivElement>(
  opts: { start?: string; stagger?: number; y?: string } = {},
) {
  const ref = useRef<T>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.querySelectorAll('.reveal-word-inner').forEach((n) => {
        (n as HTMLElement).style.transform = 'translateY(0)';
      });
      return;
    }

    const ctx = gsap.context(() => {
      const words = el.querySelectorAll('.reveal-word-inner');
      gsap.fromTo(
        words,
        // `y: 0` is load-bearing, not redundant. `.reveal-word-inner` rests on a
        // CSS `transform: translateY(110%)`, and GSAP reads a *computed*
        // transform matrix — so that percentage reaches it as a PIXEL `y`
        // (≈130px at this site's heading sizes) which it caches as the element's
        // `y`. This tween only drives `yPercent`, so without pinning `y` the
        // stale pixel offset is re-emitted every frame and each word settles
        // ~110% below its own box, hidden by the `.reveal-word` mask. The
        // reduced-motion branch below does not need this: it assigns
        // `style.transform` wholesale, which clears the offset as a side effect.
        { yPercent: 115, y: 0 },
        {
          yPercent: 0,
          duration: 1.1,
          ease: 'expo.out',
          stagger: opts.stagger ?? 0.08,
          scrollTrigger: {
            trigger: el,
            start: opts.start ?? 'top 78%',
          },
        },
      );
    }, el);

    return () => ctx.revert();
  }, [opts.start, opts.stagger, opts.y]);

  return ref;
}

/** Register plugin once at module import on client. */
if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}
