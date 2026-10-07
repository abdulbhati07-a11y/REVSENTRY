'use client';

import { useEffect, useRef } from 'react';
import { scrollStore } from '@/lib/scrollStore';

/**
 * AuroraField — a slow ember aurora that drifts behind the inner pages, layered
 * on top of the existing ember wash + AmbientGrid rather than replacing either.
 * Three heavily-blurred plumes breathe and drift via CSS keyframes; the whole
 * field also brightens with scroll velocity (the faster you scroll, the more it
 * blooms) — the "reactive scroll" flourish. Purely decorative: fixed, behind all
 * content, pointer-events-none, aria-hidden.
 *
 * Guards: no scroll-reactive rAF under prefers-reduced-motion or on coarse
 * pointers (the plumes still render, just without the velocity bloom). The
 * drift/breathe animation is gated to hover-capable, motion-OK sessions in CSS,
 * so touch devices get cheap static gradients. The landing page never mounts
 * this — it lives in PageShell only, so the cinematic scene stays untouched.
 */
export function AuroraField() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (window.matchMedia('(pointer: coarse)').matches) return;

    // Drive a single CSS var from scroll velocity, lerped for smoothness. The
    // loop only runs while there is scroll energy, then parks itself at 0 — no
    // idle rAF burning frames while the page sits still.
    let raf = 0;
    let cur = 0;
    let running = false;

    const tick = () => {
      const target = Math.min(1, Math.abs(scrollStore.velocity) / 45);
      cur += (target - cur) * 0.1;
      el.style.setProperty('--aurora-v', cur.toFixed(3));
      if (cur > 0.002 || target > 0.002) {
        raf = requestAnimationFrame(tick);
      } else {
        cur = 0;
        el.style.setProperty('--aurora-v', '0');
        running = false;
      }
    };
    const wake = () => {
      if (running) return;
      running = true;
      raf = requestAnimationFrame(tick);
    };

    const unsub = scrollStore.subscribe(wake);
    return () => {
      cancelAnimationFrame(raf);
      unsub();
    };
  }, []);

  return (
    <div
      ref={ref}
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      aria-hidden
    >
      <span
        className="aurora-layer aurora-a"
        style={
          {
            '--aurora-base': 0.5,
            top: '-12%',
            right: '-8%',
            width: '48vw',
            height: '48vw',
            background:
              'radial-gradient(circle at center, rgb(var(--ember-rgb) / 0.16), rgb(var(--ember-rgb) / 0) 70%)',
          } as React.CSSProperties
        }
      />
      <span
        className="aurora-layer aurora-b"
        style={
          {
            '--aurora-base': 0.42,
            top: '32%',
            left: '-14%',
            width: '42vw',
            height: '42vw',
            background:
              'radial-gradient(circle at center, rgb(var(--ember-deep-rgb) / 0.15), rgb(var(--ember-deep-rgb) / 0) 70%)',
          } as React.CSSProperties
        }
      />
      <span
        className="aurora-layer aurora-c"
        style={
          {
            '--aurora-base': 0.4,
            bottom: '-16%',
            left: '28%',
            width: '40vw',
            height: '40vw',
            background:
              'radial-gradient(circle at center, rgb(var(--ember-bright-rgb) / 0.12), rgb(var(--ember-bright-rgb) / 0) 70%)',
          } as React.CSSProperties
        }
      />
    </div>
  );
}
