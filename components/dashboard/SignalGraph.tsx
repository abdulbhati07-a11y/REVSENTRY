'use client';

import { useMemo } from 'react';
import { seeded } from '@/lib/utils';

interface SignalGraphProps {
  points?: number;
  height?: number;
  seed?: number;
  /** Highlight a dip near the end to echo the "revenue velocity" story. */
  dip?: boolean;
}

/**
 * An elegant area/line chart drawn as inline SVG. Deterministic (seeded) so it
 * renders identically on server and client — no hydration mismatch.
 */
export function SignalGraph({ points = 40, height = 120, seed = 7, dip = true }: SignalGraphProps) {
  const { line, area, dot } = useMemo(() => {
    const w = 320;
    const h = height;
    const pad = 6;
    const vals: number[] = [];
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
    const stepX = (w - pad * 2) / (points - 1);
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
  }, [points, height, seed, dip]);

  return (
    <svg
      viewBox={`0 0 320 ${height}`}
      className="h-full w-full"
      preserveAspectRatio="none"
      role="img"
      aria-label="Signal trend chart"
    >
      <defs>
        <linearGradient id={`sg-fill-${seed}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="rgba(255,106,0,0.28)" />
          <stop offset="100%" stopColor="rgba(255,106,0,0)" />
        </linearGradient>
        <linearGradient id={`sg-line-${seed}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#FF6A00" />
          <stop offset="100%" stopColor="#FF8A24" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#sg-fill-${seed})`} />
      <path d={line} fill="none" stroke={`url(#sg-line-${seed})`} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      <circle cx={dot[0]} cy={dot[1]} r="2.5" fill="#FF8A24" />
      <circle cx={dot[0]} cy={dot[1]} r="5" fill="none" stroke="#FF8A24" strokeWidth="0.75" opacity="0.5" />
    </svg>
  );
}
