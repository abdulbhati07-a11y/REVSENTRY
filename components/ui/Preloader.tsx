'use client';

import { useEffect, useRef, useState } from 'react';
import { BRAND } from '@/lib/constants';

interface PreloaderProps {
  onComplete: () => void;
}

/**
 * Premium preloader. Black screen, brand mark, "SYSTEM INITIALIZING", and a
 * counting percentage with a thin ember progress line. Fades out and calls
 * onComplete so the hero can begin its reveal.
 */
export function Preloader({ onComplete }: PreloaderProps) {
  const [count, setCount] = useState(0);
  const [exiting, setExiting] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let value = 0;
    let frame = 0;
    // Ease toward 100 with slight irregular stepping for a "systems" feel.
    const tick = () => {
      const remaining = 100 - value;
      value += Math.max(0.6, remaining * 0.045) + (frame % 7 === 0 ? 1.4 : 0);
      frame++;
      if (value >= 100) {
        value = 100;
        setCount(100);
        window.setTimeout(() => setExiting(true), 420);
        window.setTimeout(onComplete, 1120);
        return;
      }
      setCount(Math.floor(value));
      window.setTimeout(tick, 26);
    };
    const start = window.setTimeout(tick, 260);
    return () => window.clearTimeout(start);
  }, [onComplete]);

  return (
    <div
      ref={rootRef}
      aria-hidden
      className="fixed inset-0 z-[120] flex flex-col items-center justify-center bg-ink-900 transition-all duration-700 ease-[cubic-bezier(0.87,0,0.13,1)]"
      style={{
        opacity: exiting ? 0 : 1,
        transform: exiting ? 'scale(1.04)' : 'scale(1)',
        pointerEvents: exiting ? 'none' : 'auto',
      }}
    >
      <div className="flex flex-col items-center">
        <span className="tech-label mb-6 text-bone-soft">
          {BRAND.label}
        </span>
        <h1 className="display text-4xl tracking-wider2 text-bone sm:text-6xl">
          {BRAND.name}
        </h1>

        <div className="mt-10 flex w-[220px] flex-col items-center sm:w-[300px]">
          <div className="mb-3 flex w-full items-center justify-between">
            <span className="tech-label text-bone-mute">SYSTEM INITIALIZING</span>
            <span className="tech-label tabular-nums text-ember-bright">
              {String(count).padStart(3, '0')}%
            </span>
          </div>
          <div className="relative h-px w-full bg-bone/10">
            <div
              className="absolute inset-y-0 left-0 ember-line"
              style={{ width: `${count}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
