'use client';

import { forwardRef, useEffect, useRef, useImperativeHandle } from 'react';
import { cn } from '@/lib/utils';

interface GlassPanelProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  /** Subtle top ember hairline accent. */
  accent?: boolean;
  glow?: boolean;
  /** Lift and ember-glow on hover. Opt-in: the landing panels stay still. */
  hover?: boolean;
  /** One diagonal ember sweep on hover. Pair with `hover`. */
  sheen?: boolean;
}

/**
 * Dark smoked-glass surface. Used sparingly — panels, not everything.
 *
 * `hover` and `sheen` default to off so every panel the landing experience
 * renders behaves exactly as it always has; the inner pages opt in.
 */
export const GlassPanel = forwardRef<HTMLDivElement, GlassPanelProps>(
  (
    {
      children,
      className,
      accent = false,
      glow = false,
      hover = false,
      sheen = false,
      ...rest
    },
    ref,
  ) => {
    const innerRef = useRef<HTMLDivElement>(null);
    useImperativeHandle(ref, () => innerRef.current!);

    useEffect(() => {
      const el = innerRef.current;
      if (!el || !hover) return;

      const handleMouseEnter = () => {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        if (window.matchMedia('(pointer: coarse)').matches) return;
        el.style.transition = 'transform 0.1s cubic-bezier(0.25, 1, 0.5, 1), border-color 0.5s ease, box-shadow 0.5s ease';
        const glowEl = el.querySelector('.glass-radial-glow') as HTMLElement;
        if (glowEl) glowEl.style.opacity = '1';
      };

      const handleMouseMove = (e: MouseEvent) => {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        if (window.matchMedia('(pointer: coarse)').matches) return;

        const rect = el.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        el.style.setProperty('--mouse-x', `${x}px`);
        el.style.setProperty('--mouse-y', `${y}px`);

        const centerX = rect.width / 2;
        const centerY = rect.height / 2;
        const rotateX = ((y - centerY) / centerY) * -2; // max 2 degrees
        const rotateY = ((x - centerX) / centerX) * 2;
        const translateZ = 8; // subtle 3D lift

        el.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale3d(1.02, 1.02, 1.02) translateZ(${translateZ}px)`;
      };

      const handleMouseLeave = () => {
        el.style.transition = 'transform 0.5s cubic-bezier(0.25, 1, 0.5, 1), border-color 0.5s ease, box-shadow 0.5s ease';
        el.style.transform = '';
        el.style.removeProperty('--mouse-x');
        el.style.removeProperty('--mouse-y');
        const glowEl = el.querySelector('.glass-radial-glow') as HTMLElement;
        if (glowEl) glowEl.style.opacity = '0';
      };

      el.addEventListener('mouseenter', handleMouseEnter);
      el.addEventListener('mousemove', handleMouseMove);
      el.addEventListener('mouseleave', handleMouseLeave);

      return () => {
        el.removeEventListener('mouseenter', handleMouseEnter);
        el.removeEventListener('mousemove', handleMouseMove);
        el.removeEventListener('mouseleave', handleMouseLeave);
      };
    }, [hover]);

    return (
      <div
        ref={innerRef}
        className={cn(
          'relative overflow-hidden rounded-lg glass transition-all duration-300',
          glow && 'shadow-[0_0_60px_-20px_rgb(var(--ember-rgb)_/_0.35)]',
          hover && 'hover-lift hover:border-ember/25',
          sheen && 'hover-sheen',
          className,
        )}
        {...rest}
      >
        {accent && (
          <span className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-ember/60 to-transparent" />
        )}
        {hover && (
          <div
            className="glass-radial-glow pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500"
            style={{
              background: 'radial-gradient(130px circle at var(--mouse-x, -999px) var(--mouse-y, -999px), rgb(var(--ember-rgb) / 0.12), transparent 80%)',
              mixBlendMode: 'screen',
            }}
          />
        )}
        {children}
      </div>
    );
  },
);

GlassPanel.displayName = 'GlassPanel';
