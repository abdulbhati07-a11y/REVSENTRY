'use client';

import { forwardRef } from 'react';
import { cn } from '@/lib/utils';

interface GlassPanelProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  /** Subtle top ember hairline accent. */
  accent?: boolean;
  glow?: boolean;
}

/**
 * Dark smoked-glass surface. Used sparingly — panels, not everything.
 */
export const GlassPanel = forwardRef<HTMLDivElement, GlassPanelProps>(
  ({ children, className, accent = false, glow = false, ...rest }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          'relative overflow-hidden rounded-lg glass',
          glow && 'shadow-[0_0_60px_-20px_rgba(255,106,0,0.35)]',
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
