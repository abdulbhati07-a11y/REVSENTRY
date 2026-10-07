'use client';

import { useMemo, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { EASE } from '@/lib/animations';
import { useIsomorphicLayoutEffect } from '@/hooks/useIsomorphicLayoutEffect';
import { seeded } from '@/lib/utils';

if (typeof window !== 'undefined') gsap.registerPlugin(ScrollTrigger);

interface SignalGraphProps {
  points?: number;
  height?: number;
  seed?: number;
  /** Highlight a dip near the end to echo the "revenue velocity" story. */
  dip?: boolean;
  /**
   * A real series to plot, oldest first — one entry per day. When supplied, the
   * seeded generator below is bypassed entirely and the line is the store's
   * actual numbers. Callers that omit it (the landing page's product shot) keep
   * rendering the illustrative curve exactly as before.
   */
  values?: number[];
  /**
   * Draw the line on when the chart scrolls into view. Opt-in: on the landing
   * page the same chart is part of a still product shot inside the 3D scene.
   */
  animate?: boolean;
}

/**
 * An elegant area/line chart drawn as inline SVG. Deterministic (seeded) so it
 * renders identically on server and client — no hydration mismatch.
 *
 * With `animate`, the stroke draws itself from left to right, the fill washes in
 * behind it and the head marker lands last. The dash offset is applied before
 * the first paint, so the chart never flashes complete-then-empty.
 */
export function SignalGraph({
  points = 40,
  height = 120,
  seed = 7,
  dip = true,
  animate = false,
  values,
}: SignalGraphProps) {
  const root = useRef<SVGSVGElement>(null);
  const { line, area, dot } = useMemo(() => {
    const w = 320;
    const h = height;
    const pad = 6;
    let vals: number[];
    if (values) {
      // Real series. Normalised into the same band the seeded chart occupies so
      // the line keeps identical padding either way, and a flat series (every
      // day the same) sits on the centre line instead of collapsing to zero.
      const src = values.length === 1 ? [values[0], values[0]] : values;
      const min = Math.min(...src);
      const max = Math.max(...src);
      const span = max - min;
      vals = src.map((v) => 0.08 + (span > 0 ? (v - min) / span : 0.5) * 0.84);
    } else {
      vals = [];
      let acc = 0.5;
      for (let i = 0; i < points; i++) {
        acc += (seeded(seed + i) - 0.5) * 0.22;
        acc = Math.max(0.18, Math.min(0.9, acc));
        // gentle upward drift then a dip toward the end
        const drift = (i / points) * 0.25;
        let v = acc + drift;
        if (dip && i > points * 0.72) {
          v -= (i - points * 0.72) / points * 1.5;
        }
        vals.push(Math.max(0.08, Math.min(0.95, v)));
      }
    }
    const stepX = (w - pad * 2) / (vals.length - 1);
    const toXY = (v: number, i: number) => {
      const x = pad + i * stepX;
      const y = pad + (1 - v) * (h - pad * 2);
      return [x, y] as const;
    };
    const pts = vals.map(toXY);
    const line = pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
    const area = `${line} L${pts[pts.length - 1][0].toFixed(1)},${h - pad} L${pad},${h - pad} Z`;
    const dot = pts[pts.length - 1];
    return { line, area, dot };
  }, [points, height, seed, dip, values]);

  useIsomorphicLayoutEffect(() => {
    const svg = root.current;
    if (!svg || !animate) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const stroke = svg.querySelector<SVGPathElement>('[data-line]');
    const fill = svg.querySelector<SVGPathElement>('[data-area]');
    const head = svg.querySelector<SVGCircleElement>('[data-head]');
    const halo = svg.querySelector<SVGCircleElement>('[data-halo]');
    if (!stroke) return;

    const len = stroke.getTotalLength();

    const ctx = gsap.context(() => {
      gsap.set(stroke, { strokeDasharray: len, strokeDashoffset: len });
      if (fill) gsap.set(fill, { opacity: 0 });
      if (head) gsap.set(head, { opacity: 0, scale: 0.4, transformOrigin: 'center' });
      if (halo) gsap.set(halo, { opacity: 0, scale: 0.4, transformOrigin: 'center' });

      const tl = gsap.timeline({
        scrollTrigger: { trigger: svg, start: 'top 88%' },
      });
      tl.to(stroke, {
        strokeDashoffset: 0,
        duration: 1.8,
        ease: EASE.cinematic,
        // Leave no inline dash behind, so a resize cannot clip the finished line.
        clearProps: 'strokeDasharray,strokeDashoffset',
      });
      if (fill) tl.to(fill, { opacity: 1, duration: 1.1, ease: 'sine.inOut' }, 0.35);
      if (head) tl.to(head, { opacity: 1, scale: 1, duration: 0.5, ease: 'back.out(2)' }, 1.35);
      // The halo rests at half opacity, matching the static chart.
      if (halo) tl.to(halo, { opacity: 0.5, scale: 1, duration: 0.7, ease: 'power2.out' }, 1.45);
    }, svg);

    return () => ctx.revert();
  }, [animate, line]);

  return (
    <svg
      ref={root}
      viewBox={`0 0 320 ${height}`}
      className="h-full w-full"
      preserveAspectRatio="none"
      role="img"
      aria-label="Signal trend chart"
    >
      <defs>
        <linearGradient id={`sg-fill-${seed}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="rgb(var(--ember-rgb) / 0.28)" />
          <stop offset="100%" stopColor="rgb(var(--ember-rgb) / 0)" />
        </linearGradient>
        <linearGradient id={`sg-line-${seed}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="rgb(var(--ember-rgb))" />
          <stop offset="100%" stopColor="rgb(var(--ember-bright-rgb))" />
        </linearGradient>
      </defs>
      <path data-area d={area} fill={`url(#sg-fill-${seed})`} />
      <path data-line d={line} fill="none" stroke={`url(#sg-line-${seed})`} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      <circle data-head cx={dot[0]} cy={dot[1]} r="2.5" fill="rgb(var(--ember-bright-rgb))" />
      <circle data-halo cx={dot[0]} cy={dot[1]} r="5" fill="none" stroke="rgb(var(--ember-bright-rgb))" strokeWidth="0.75" opacity="0.5" />
    </svg>
  );
}
