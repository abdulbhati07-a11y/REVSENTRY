'use client';

import { useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { EASE } from '@/lib/animations';
import { useIsomorphicLayoutEffect } from '@/hooks/useIsomorphicLayoutEffect';

if (typeof window !== 'undefined') gsap.registerPlugin(ScrollTrigger);

/** Split "$48.2K" / "-8.4%" into prefix, number and suffix. */
function parse(value: string) {
  const m = /^([^\d-]*)(-?[\d,]*\.?\d+)(.*)$/.exec(value.trim());
  if (!m) return null;
  const raw = m[2].replace(/,/g, '');
  const decimals = raw.includes('.') ? raw.split('.')[1].length : 0;
  const grouped = m[2].includes(',');
  return { prefix: m[1], target: Number(raw), suffix: m[3], decimals, grouped };
}

/**
 * Counts a numeric value up to its final figure when it scrolls into view.
 *
 * The final value is what renders server-side, so search engines and scriptless
 * readers see the real number; the count is applied on top. Non-numeric strings
 * pass through untouched, which keeps it safe to wrap any metric.
 */
export function CountUp({
  value,
  className,
  duration = 1.6,
  delay = 0,
}: {
  value: string;
  className?: string;
  duration?: number;
  delay?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);

  useIsomorphicLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const parsed = parse(value);
    if (!parsed) return;
    const { prefix, target, suffix, decimals, grouped } = parsed;

    const format = (n: number) => {
      const fixed = Math.abs(n).toFixed(decimals);
      const [int, frac] = fixed.split('.');
      const body = grouped ? Number(int).toLocaleString('en-US') : int;
      const sign = n < 0 ? '-' : '';
      return `${prefix}${sign}${body}${frac ? `.${frac}` : ''}${suffix}`;
    };

    const ctx = gsap.context(() => {
      const state = { n: 0 };
      el.textContent = format(0);
      gsap.to(state, {
        n: target,
        duration,
        delay,
        ease: EASE.cinematic,
        onUpdate: () => {
          el.textContent = format(state.n);
        },
        // Snap back to the authored string so formatting is always exact.
        onComplete: () => {
          el.textContent = value;
        },
        scrollTrigger: { trigger: el, start: 'top 92%' },
      });
    }, el);

    return () => {
      ctx.revert();
      el.textContent = value;
    };
  }, [value, duration, delay]);

  return (
    <span ref={ref} className={className}>
      {value}
    </span>
  );
}
