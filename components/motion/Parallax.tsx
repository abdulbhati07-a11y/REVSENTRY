'use client';

import { useParallax, type ParallaxOptions } from '@/hooks/useParallax';

interface ParallaxProps extends ParallaxOptions {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  /** Decorative layers should not be announced. */
  ariaHidden?: boolean;
}

/**
 * A depth plane. Give sibling layers different `y` values and they separate as
 * the page scrolls — background wash drifting slowly, foreground detail moving
 * faster — the same trick that seats the landing DOM into its 3D scene.
 */
export function Parallax({
  children,
  className,
  style,
  ariaHidden,
  ...opts
}: ParallaxProps) {
  const ref = useParallax<HTMLDivElement>(opts);
  return (
    <div ref={ref} className={className} style={style} aria-hidden={ariaHidden}>
      {children}
    </div>
  );
}
