'use client';

import { forwardRef } from 'react';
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
    return (
      <div
        ref={ref}
        className={cn(
          'relative overflow-hidden rounded-lg glass',
          glow && 'shadow-[0_0_60px_-20px_rgba(255,106,0,0.35)]',
          hover && 'hover-lift hover:border-ember/25',
          sheen && 'hover-sheen',
          className,
        )}
        {...rest}
      >
        {accent && (
          <span className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-ember/60 to-transparent" />
        )}
        {children}
      </div>
    );
  },
);

GlassPanel.displayName = 'GlassPanel';
