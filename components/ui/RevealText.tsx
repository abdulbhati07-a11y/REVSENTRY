'use client';

import { Fragment } from 'react';
import { cn } from '@/lib/utils';

/**
 * Splits text into masked word spans for the GSAP word-reveal. Preserves
 * explicit line breaks passed as '\n'.
 */
export function RevealText({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  const lines = text.split('\n');
  return (
    <span className={className}>
      {lines.map((line, li) => (
        <Fragment key={li}>
          {li > 0 && <br />}
          {line.split(' ').map((word, wi) => (
            <span key={wi} className="reveal-word">
              <span className="reveal-word-inner">{word}</span>
              {wi < line.split(' ').length - 1 ? ' ' : ''}
            </span>
          ))}
        </Fragment>
      ))}
    </span>
  );
}

/** Non-animated grouping wrapper used by sections. */
export function SectionShell({
  id,
  children,
  className,
  full = true,
}: {
  id: string;
  children: React.ReactNode;
  className?: string;
  full?: boolean;
}) {
  return (
    <section
      id={id}
      className={cn(
        'relative z-10 mx-auto w-full max-w-[1600px] px-5 sm:px-8',
        full && 'flex min-h-screen flex-col justify-center py-24',
        className,
      )}
    >
      {children}
    </section>
  );
}
