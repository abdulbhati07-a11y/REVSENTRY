'use client';

import { useRef, useState, useCallback } from 'react';
import { ArrowRight } from 'lucide-react';
import { SmartLink } from '@/components/ui/SmartLink';
import { cn } from '@/lib/utils';

interface MagneticButtonProps {
  children: React.ReactNode;
  onClick?: () => void;
  href?: string;
  variant?: 'solid' | 'ghost';
  showArrow?: boolean;
  strength?: number;
  className?: string;
  ariaLabel?: string;
}

/**
 * Reusable magnetic button. The label + arrow subtly follow the cursor within
 * the element, then spring back on leave. Movement is intentionally restrained.
 */
export function MagneticButton({
  children,
  onClick,
  href,
  variant = 'solid',
  showArrow = true,
  strength = 0.35,
  className,
  ariaLabel,
}: MagneticButtonProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLSpanElement>(null);
  const arrowRef = useRef<HTMLSpanElement>(null);
  const [hovered, setHovered] = useState(false);

  const onMove = useCallback(
    (e: React.MouseEvent) => {
      const el = wrapRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const relX = e.clientX - (rect.left + rect.width / 2);
      const relY = e.clientY - (rect.top + rect.height / 2);
      const x = relX * strength;
      const y = relY * strength;
      if (contentRef.current) {
        contentRef.current.style.transform = `translate(${x}px, ${y}px)`;
      }
      el.style.transform = `translate(${x * 0.4}px, ${y * 0.4}px)`;
    },
    [strength],
  );

  const onLeave = useCallback(() => {
    setHovered(false);
    const el = wrapRef.current;
    if (el) el.style.transform = 'translate(0px, 0px)';
    if (contentRef.current) contentRef.current.style.transform = 'translate(0px, 0px)';
  }, []);

  const inner = (
    <>
      <span className="absolute inset-0 rounded-full transition-opacity duration-500">
        {variant === 'solid' && (
          <span
            className={cn(
              'absolute inset-0 rounded-full bg-ember transition-opacity duration-500',
              hovered ? 'opacity-100' : 'opacity-90',
            )}
          />
        )}
      </span>
      <span
        aria-hidden
        className={cn(
          'pointer-events-none absolute -inset-3 rounded-full blur-xl transition-opacity duration-500',
          hovered ? 'opacity-70' : 'opacity-0',
          variant === 'solid' ? 'bg-ember/50' : 'bg-ember/25',
        )}
      />
      <span
        ref={contentRef}
        className="relative z-10 inline-flex items-center gap-2.5 transition-transform duration-300 ease-out"
      >
        <span className="whitespace-nowrap">{children}</span>
        {showArrow && (
          <span
            ref={arrowRef}
            className={cn(
              'inline-flex transition-transform duration-300 ease-out',
              hovered ? 'translate-x-1' : 'translate-x-0',
            )}
          >
            <ArrowRight size={16} strokeWidth={2} />
          </span>
        )}
      </span>
    </>
  );

  const baseCls = cn(
    'group relative inline-flex items-center justify-center rounded-full px-8 py-4',
    'display text-[0.78rem] tracking-wider2 transition-colors duration-300',
    variant === 'solid'
      ? 'text-ember-fg'
      : 'text-bone border border-bone/15 hover:border-ember/50',
    className,
  );

  return (
    <div
      ref={wrapRef}
      className="inline-flex transition-transform duration-300 ease-out"
      onMouseMove={onMove}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={onLeave}
      data-cursor="expand"
    >
      {href ? (
        <SmartLink href={href} className={baseCls} aria-label={ariaLabel}>
          {inner}
        </SmartLink>
      ) : (
        <button type="button" onClick={onClick} className={baseCls} aria-label={ariaLabel}>
          {inner}
        </button>
      )}
    </div>
  );
}
