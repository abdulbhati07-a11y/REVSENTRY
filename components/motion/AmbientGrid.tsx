'use client';

import { useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useIsomorphicLayoutEffect } from '@/hooks/useIsomorphicLayoutEffect';

if (typeof window !== 'undefined') gsap.registerPlugin(ScrollTrigger);

/**
 * The slowest depth plane on an inner page: a hairline grid and an ember bloom
 * that drift a little against the document as it scrolls.
 *
 * On the landing page that sense of depth comes from the 3D scene sitting
 * behind the DOM. Inner pages deliberately do not mount that canvas, so this
 * stands in for it — a few hundred bytes of CSS gradient instead of WebGL.
 */
export function AmbientGrid({ intensity = 1 }: { intensity?: number }) {
  const ref = useRef<HTMLDivElement>(null);

  useIsomorphicLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (window.matchMedia('(pointer: coarse)').matches) return;

    const ctx = gsap.context(() => {
      gsap.to(el.querySelectorAll('[data-depth]'), {
        y: (i) => [140, -90][i] ?? 0,
        ease: 'none',
        scrollTrigger: {
          trigger: document.documentElement,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 1.2,
        },
      });
    }, el);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={ref} className="pointer-events-none fixed inset-0 z-0" aria-hidden>
      <div
        data-depth
        className="grid-hairlines absolute -inset-y-40 inset-x-0"
        style={{ opacity: 0.5 * intensity }}
      />
      <div
        data-depth
        className="absolute -inset-y-40 inset-x-0"
        style={{
          background:
            'radial-gradient(70% 45% at 78% 8%, rgb(var(--ember-rgb) / 0.07), transparent 62%)',
          opacity: intensity,
        }}
      />
    </div>
  );
}
