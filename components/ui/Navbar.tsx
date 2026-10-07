'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { BRAND } from '@/lib/constants';
import { isCurrentPath, navLinksFor } from '@/lib/nav';
import { useAuth } from '@/components/auth/AuthProvider';
import { SmartLink } from '@/components/ui/SmartLink';
import { MobileNav } from '@/components/ui/MobileNav';
import { Logo } from '@/components/ui/Logo';
import { useScrollProgress } from '@/hooks/useScrollProgress';

/**
 * Fixed navigation that floats free of the top edge as a glass capsule. It is
 * translucent from the first frame and thickens once the visitor scrolls past
 * the hero — see `.nav-pill` in app/globals.css for the surface itself.
 */
export function Navbar() {
  const progress = useScrollProgress();
  const pathname = usePathname();
  const { user } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const raf = useRef(0);

  useEffect(() => {
    // debounce via rAF; progress already comes from Lenis
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => setScrolled(progress > 0.03));
    return () => cancelAnimationFrame(raf.current);
  }, [progress]);

  return (
    /* The header carries no padding of its own so the scrim behind the capsule
       can span the full viewport. The inset that lifts the pill off the edges
       lives on the wrapper inside, sized so the pill's lower edge lands on the
       64px the hero already clears. */
    <header className="fixed inset-x-0 top-0 z-50">
      <div className="nav-scrim" aria-hidden />

      <div className="px-4 pt-2.5 sm:px-6 md:pt-3">
        <nav
          data-scrolled={scrolled ? 'true' : 'false'}
          className="nav-pill mx-auto flex h-14 max-w-[1600px] items-center justify-between pl-5 pr-2 sm:pl-6 sm:pr-2.5 md:h-16"
        >
          <SmartLink
            href="/#hero"
            className="display flex items-center gap-2.5 text-base tracking-wider2 text-bone md:text-lg"
            data-cursor="expand"
          >
            <Logo />
            {BRAND.name}
          </SmartLink>

          <ul className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-7 md:flex lg:gap-9">
            {navLinksFor(Boolean(user)).map((link) => {
              const current = isCurrentPath(pathname, link.href);
              return (
                <li key={link.label}>
                  <SmartLink
                    href={link.href}
                    aria-current={current ? 'page' : undefined}
                    /* `relative` is what the marker anchors to. It changes
                       nothing at rest — a relatively-positioned inline box is
                       laid out exactly like a static one. */
                    className="tech-label relative whitespace-nowrap transition-colors duration-300 hover:text-bone"
                    data-cursor="expand"
                  >
                    {current && <span className="nav-dot" aria-hidden />}
                    {link.label}
                  </SmartLink>
                </li>
              );
            })}
          </ul>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Renders nothing at or above 768px, where the capsule's own links
                are visible. */}
            <MobileNav />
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
      </div>
    </header>
  );
}
