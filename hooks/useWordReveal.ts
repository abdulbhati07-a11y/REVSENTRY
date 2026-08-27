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
        { yPercent: 115 },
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
