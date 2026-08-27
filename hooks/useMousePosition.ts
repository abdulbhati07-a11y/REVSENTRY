'use client';

import { useEffect, useRef } from 'react';

interface Pointer {
  x: number;
  y: number;
  /** Normalized -1..1 with 0 at center. */
  nx: number;
  ny: number;
}

/**
 * Mouse position via a ref (no per-frame React state updates).
 * Read `ref.current` inside rAF / GSAP tickers.
 */
export function useMousePosition() {
  const pointer = useRef<Pointer>({ x: 0, y: 0, nx: 0, ny: 0 });

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const { innerWidth: w, innerHeight: h } = window;
      pointer.current.x = e.clientX;
      pointer.current.y = e.clientY;
      pointer.current.nx = (e.clientX / w) * 2 - 1;
      pointer.current.ny = (e.clientY / h) * 2 - 1;
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMove);
  }, []);

  return pointer;
}
