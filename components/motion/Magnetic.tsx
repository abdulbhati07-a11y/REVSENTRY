'use client';

import { useCallback, useRef } from 'react';
import { gsap } from 'gsap';
import { cn } from '@/lib/utils';

/**
 * Wraps any element in the restrained magnetic pull the landing CTAs use: the
 * content drifts toward the cursor while it is inside, then springs back.
 *
 * Unlike `MagneticButton` this adds no styling of its own, so it can wrap a
 * card, a heading or a link without changing how that thing looks. Pointer
 * handlers simply never fire on touch devices, and the transform is quietly
 * skipped for visitors who prefer reduced motion.
 */
export function Magnetic({
  children,
  className,
  strength = 0.14,
  /** Extra scale applied while hovered. */
  lift = 0,
}: {
  children: React.ReactNode;
  className?: string;
  strength?: number;
  lift?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const allowed = useRef<boolean | null>(null);

  const enabled = useCallback(() => {
    if (allowed.current === null) {
      allowed.current =
        window.matchMedia('(hover: hover)').matches &&
        !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
    return allowed.current;
  }, []);

  const onMove = useCallback(
    (e: React.MouseEvent) => {
      const el = ref.current;
      if (!el || !enabled()) return;
      const r = el.getBoundingClientRect();
      gsap.to(el, {
        x: (e.clientX - (r.left + r.width / 2)) * strength,
        y: (e.clientY - (r.top + r.height / 2)) * strength,
        scale: 1 + lift,
        duration: 0.6,
        ease: 'power3.out',
        overwrite: 'auto',
      });
    },
    [strength, lift, enabled],
  );

  const onLeave = useCallback(() => {
    const el = ref.current;
    if (!el || !enabled()) return;
    gsap.to(el, {
      x: 0,
      y: 0,
      scale: 1,
      duration: 0.9,
      ease: 'elastic.out(1, 0.6)',
      overwrite: 'auto',
    });
  }, [enabled]);

  return (
    <div
      ref={ref}
      className={cn('will-change-transform', className)}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
    >
      {children}
    </div>
  );
}
