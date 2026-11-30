'use client';

import { useId, useMemo, useRef, useState, type PointerEvent } from 'react';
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
  interactive?: boolean;
  label?: string;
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
  interactive = false,
  label = 'Signal trend chart',
}: SignalGraphProps) {
  const root = useRef<SVGSVGElement>(null);
  const gradientId = useId().replace(/:/g, '');
  const [selected, setSelected] = useState<number | null>(null);
  const { line, area, dot, coordinates, readings } = useMemo(() => {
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
    return { line, area, dot, coordinates: pts, readings: vals };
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

  const selectedIndex = selected === null ? null : Math.min(selected, coordinates.length - 1);
  const selectedPoint = selectedIndex === null ? null : coordinates[selectedIndex];
  const reading = selectedIndex === null ? '' : values
    ? String(values[Math.min(selectedIndex, values.length - 1)])
    : `${Math.round(readings[selectedIndex] * 100)} trend index`;
  const inspectPoint = (event: PointerEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const position = ((event.clientX - rect.left) / rect.width * 320 - 6) / 308;
    setSelected(Math.max(0, Math.min(coordinates.length - 1, Math.round(position * (coordinates.length - 1)))));
  };

  return (
    <div className="relative h-full min-h-[120px] w-full">
      {interactive && selectedIndex !== null && (
        <div className="pointer-events-none absolute left-2 top-1 z-10 rounded border border-ember/25 bg-ink-900 px-2 py-1 text-xs text-bone" aria-live="polite">
          Day {selectedIndex + 1} · {reading}{!values && ' · sample'}
        </div>
      )}
    <svg
      ref={root}
      viewBox={`0 0 320 ${height}`}
      className="h-full w-full"
      preserveAspectRatio="none"
      role={interactive ? 'slider' : 'img'}
      aria-label={interactive ? `${label}. Use arrow keys to inspect daily readings.` : label}
      tabIndex={interactive ? 0 : undefined}
      aria-valuemin={interactive ? 1 : undefined}
      aria-valuemax={interactive ? coordinates.length : undefined}
      aria-valuenow={interactive ? (selectedIndex ?? 0) + 1 : undefined}
      aria-valuetext={interactive ? `Day ${(selectedIndex ?? 0) + 1}${reading ? `, ${reading}` : ''}` : undefined}
      onPointerMove={interactive ? inspectPoint : undefined}
      onPointerDown={interactive ? inspectPoint : undefined}
      onPointerLeave={interactive ? (event) => { if (event.pointerType === 'mouse') setSelected(null); } : undefined}
      onFocus={interactive ? () => setSelected(0) : undefined}
      onBlur={interactive ? () => setSelected(null) : undefined}
      onKeyDown={interactive ? (event) => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        setSelected(event.key === 'Home' ? 0 : event.key === 'End' ? coordinates.length - 1
          : Math.max(0, Math.min(coordinates.length - 1, (selectedIndex ?? 0) + (event.key === 'ArrowRight' ? 1 : -1))));
      } : undefined}
    >
      <defs>
        <linearGradient id={`sg-fill-${gradientId}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="rgb(var(--ember-rgb) / 0.28)" />
          <stop offset="100%" stopColor="rgb(var(--ember-rgb) / 0)" />
        </linearGradient>
        <linearGradient id={`sg-line-${gradientId}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="rgb(var(--ember-rgb))" />
          <stop offset="100%" stopColor="rgb(var(--ember-bright-rgb))" />
        </linearGradient>
      </defs>
      <path data-area d={area} fill={`url(#sg-fill-${gradientId})`} />
      <path data-line d={line} fill="none" stroke={`url(#sg-line-${gradientId})`} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      <circle data-head cx={dot[0]} cy={dot[1]} r="2.5" fill="rgb(var(--ember-bright-rgb))" />
      <circle data-halo cx={dot[0]} cy={dot[1]} r="5" fill="none" stroke="rgb(var(--ember-bright-rgb))" strokeWidth="0.75" opacity="0.5" />
      {selectedPoint && interactive && (
        <g pointerEvents="none">
          <line x1={selectedPoint[0]} x2={selectedPoint[0]} y1="6" y2={height - 6} stroke="rgb(var(--ember-bright-rgb))" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
          <circle cx={selectedPoint[0]} cy={selectedPoint[1]} r="3" fill="rgb(var(--ember-bright-rgb))" />
        </g>
      )}
    </svg>
    </div>
  );
}
