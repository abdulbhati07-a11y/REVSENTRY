'use client';

import { useEffect, useRef } from 'react';
import { useMediaQuery } from '@/hooks/useMediaQuery';

/**
 * Custom cursor: a small dot that tracks precisely, and a lagging outer ring
 * that expands over interactive elements (marked with [data-cursor="expand"]
 * or native a/button). Disabled on touch / coarse pointers.
 */
export function CustomCursor() {
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const hasFinePointer = useMediaQuery('(hover: hover) and (pointer: fine)');

  useEffect(() => {
    if (!hasFinePointer) return;

    const dot = dotRef.current;
    const ring = ringRef.current;
    if (!dot || !ring) return;

    let mouseX = window.innerWidth / 2;
    let mouseY = window.innerHeight / 2;
    let ringX = mouseX;
    let ringY = mouseY;
    let raf = 0;
    let expanded = false;

    const onMove = (e: MouseEvent) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
      dot.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0) translate(-50%, -50%)`;

      const target = e.target as HTMLElement | null;
      const interactive =
        !!target?.closest('a, button, [data-cursor="expand"], input, [role="button"]');
      if (interactive !== expanded) {
        expanded = interactive;
        ring.style.width = expanded ? '58px' : '34px';
        ring.style.height = expanded ? '58px' : '34px';
        ring.style.borderColor = expanded
          ? 'rgb(var(--ember-rgb) / 0.9)'
          : 'rgb(var(--bone-rgb) / 0.4)';
        ring.style.background = expanded ? 'rgb(var(--ember-rgb) / 0.06)' : 'transparent';
      }
    };

    const tick = () => {
      ringX += (mouseX - ringX) * 0.18;
      ringY += (mouseY - ringY) * 0.18;
      ring.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(-50%, -50%)`;
      raf = requestAnimationFrame(tick);
    };

    const onDown = () => (dot.style.opacity = '0.4');
    const onUp = () => (dot.style.opacity = '1');
    const onLeaveWin = () => {
      dot.style.opacity = '0';
      ring.style.opacity = '0';
    };
    const onEnterWin = () => {
      dot.style.opacity = '1';
      ring.style.opacity = '1';
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    window.addEventListener('mousedown', onDown);
    window.addEventListener('mouseup', onUp);
    document.addEventListener('mouseleave', onLeaveWin);
    document.addEventListener('mouseenter', onEnterWin);
    raf = requestAnimationFrame(tick);

    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('mouseup', onUp);
      document.removeEventListener('mouseleave', onLeaveWin);
      document.removeEventListener('mouseenter', onEnterWin);
      cancelAnimationFrame(raf);
    };
  }, [hasFinePointer]);

  if (!hasFinePointer) return null;

  return (
    <>
      <div
        ref={dotRef}
        className="pointer-events-none fixed left-0 top-0 z-[100] h-1.5 w-1.5 rounded-full bg-ember"
        style={{ boxShadow: '0 0 12px rgb(var(--ember-rgb) / 0.9)' }}
      />
      <div
        ref={ringRef}
        className="pointer-events-none fixed left-0 top-0 z-[100] rounded-full border"
        style={{
          width: 34,
          height: 34,
          borderColor: 'rgb(var(--bone-rgb) / 0.4)',
          transition:
            'width 0.28s cubic-bezier(0.16,1,0.3,1), height 0.28s cubic-bezier(0.16,1,0.3,1), border-color 0.3s, background 0.3s, opacity 0.3s',
        }}
      />
    </>
  );
}
