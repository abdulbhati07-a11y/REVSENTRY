'use client';

import { useEffect, useRef, useState } from 'react';
import { NAV_LINKS, BRAND } from '@/lib/constants';
import { SmartLink } from '@/components/ui/SmartLink';
import { Logo } from '@/components/ui/Logo';
import { useScrollProgress } from '@/hooks/useScrollProgress';
import { cn } from '@/lib/utils';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

/**
 * Fixed, transparent navigation that gains a subtle backdrop blur once the
 * visitor scrolls past the hero. Minimal by design.
 */
export function Navbar() {
  const progress = useScrollProgress();
  const [scrolled, setScrolled] = useState(false);
  const raf = useRef(0);

  useEffect(() => {
    // debounce via rAF; progress already comes from Lenis
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => setScrolled(progress > 0.03));
    return () => cancelAnimationFrame(raf.current);
  }, [progress]);

  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-50 transition-all duration-500',
        scrolled
          ? 'border-b border-bone/5 bg-ink-900/50 backdrop-blur-md'
          : 'border-b border-transparent bg-transparent',
      )}
    >
      <nav className="mx-auto flex h-16 max-w-[1600px] items-center justify-between px-5 sm:px-8 md:h-20">
        <SmartLink
          href="/#hero"
          className="display flex items-center gap-2.5 text-base tracking-wider2 text-bone md:text-lg"
          data-cursor="expand"
        >
          <Logo />
          {BRAND.name}
        </SmartLink>

        <ul className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-7 md:flex lg:gap-9">
          {NAV_LINKS.map((link) => (
            <li key={link.label}>
              <SmartLink
                href={link.href}
                className="tech-label whitespace-nowrap transition-colors duration-300 hover:text-bone"
                data-cursor="expand"
              >
                {link.label}
              </SmartLink>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-2 sm:gap-3">
          <ThemeToggle />
          <SmartLink
            href="/signup"
            className="group inline-flex items-center gap-2 rounded-full border border-bone/15 px-4 py-2 transition-colors duration-300 hover:border-ember/60"
            data-cursor="expand"
          >
            <span className="tech-label text-bone group-hover:text-ember-bright">
              START FREE
            </span>
            <span className="text-ember-bright transition-transform duration-300 group-hover:translate-x-0.5">
              →
            </span>
          </SmartLink>
        </div>
      </nav>
    </header>
  );
}
