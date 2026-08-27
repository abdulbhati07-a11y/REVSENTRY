'use client';

import { useReveal, type RevealOptions } from '@/hooks/useReveal';

type Tag = 'div' | 'section' | 'span' | 'li' | 'ul' | 'ol' | 'dl' | 'header' | 'aside' | 'p';

interface RevealProps extends RevealOptions {
  children: React.ReactNode;
  className?: string;
  id?: string;
  as?: Tag;
  style?: React.CSSProperties;
}

/**
 * Reveals its own box when it scrolls into view.
 *
 * Content is rendered visible and unstyled; the motion is layered on top in a
 * pre-paint layout effect. If JavaScript never runs, or the visitor prefers
 * reduced motion, the page is simply a static version of itself — never blank.
 */
export function Reveal({
  children,
  className,
  id,
  as: Tag = 'div',
  style,
  ...opts
}: RevealProps) {
  const ref = useReveal<HTMLElement>({ ...opts, childSelector: null });
  return (
    <Tag
      ref={ref as React.Ref<never>}
      id={id}
      className={className}
      style={style}
    >
      {children}
    </Tag>
  );
}

/**
 * Reveals descendants marked `data-reveal-child` in sequence — the staggered
 * cascade the landing page uses for its status strips and metric tiles.
 */
export function RevealGroup({
  children,
  className,
  id,
  as: Tag = 'div',
  style,
  ...opts
}: RevealProps) {
  const ref = useReveal<HTMLElement>(opts);
  return (
    <Tag
      ref={ref as React.Ref<never>}
      id={id}
      className={className}
      style={style}
    >
      {children}
    </Tag>
  );
}
