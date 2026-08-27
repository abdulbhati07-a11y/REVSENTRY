'use client';

import { cn } from '@/lib/utils';

interface TechnicalLabelProps {
  children: React.ReactNode;
  className?: string;
  /** Show the small leading ember indicator dot. */
  dot?: boolean;
  as?: 'span' | 'div' | 'p';
}

/**
 * A small monospaced technical caption — the connective tissue of the UI.
 * e.g. "SYSTEM STATUS  ●  OPERATIONAL"
 */
export function TechnicalLabel({
  children,
  className,
  dot = false,
  as: Tag = 'span',
}: TechnicalLabelProps) {
  return (
    <Tag className={cn('tech-label inline-flex items-center gap-2', className)}>
      {dot && (
        <span className="relative inline-flex h-1.5 w-1.5">
          <span className="absolute inset-0 rounded-full bg-ember animate-ping opacity-60" />
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-ember" />
        </span>
      )}
      {children}
    </Tag>
  );
}
