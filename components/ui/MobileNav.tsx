'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Menu, X } from 'lucide-react';
import { isCurrentPath, navLinksFor } from '@/lib/nav';
import { useAuth } from '@/components/auth/AuthProvider';
import { SmartLink } from '@/components/ui/SmartLink';
import { useMediaQuery } from '@/hooks/useMediaQuery';

/**
 * The capsule's navigation, for viewports too narrow to hold it.
 *
 * Below 768px the centre `<ul>` is `hidden`, which left the header with nothing
 * but the wordmark and the CTA — a phone could not reach Pricing, About or Login
 * without scrolling to the footer. This is that same `NAV_LINKS` list, rendered
 * from the same constant so the two can never disagree about what the site
 * contains.
 *
 * It is one component rather than a button and a panel because they share the
 * open state, and it is placed *inside* the capsule so the panel can anchor to
 * it: `.nav-pill` is `position: relative` and deliberately has no
 * `overflow: hidden`, so an absolutely positioned child hangs below the capsule
 * without being clipped. The wrapper is `md:hidden`, so at or above the
 * breakpoint this renders nothing and the header is exactly as it was.
 *
 * Scroll is deliberately not locked while it is open. Lenis owns the window
 * scroll position, and stopping and restarting it to hold a five-item menu is a
 * lot of moving parts to buy nothing — the panel is fixed to the header, so it
 * simply travels with the page.
 */
export function MobileNav() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const { user } = useAuth();
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const rootRef = useRef<HTMLDivElement>(null);

  // Past the breakpoint the capsule takes its links back, so a panel left open
  // through a resize would be a second copy of the navigation floating over it.
  useEffect(() => {
    if (isDesktop) setOpen(false);
  }, [isDesktop]);

  useEffect(() => {
    if (!open) return;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (target && !rootRef.current?.contains(target)) setOpen(false);
    };

    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="md:hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="mobile-nav"
        aria-label={open ? 'Close menu' : 'Open menu'}
        data-cursor="expand"
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-bone/15 text-bone transition-colors duration-300 hover:border-ember/60"
      >
        {open ? <X size={16} aria-hidden /> : <Menu size={16} aria-hidden />}
      </button>

      {/* Kept mounted so it can animate out. `visibility` carries the closed
          state rather than `display`, which also takes the links out of the tab
          order while it is shut. */}
      <div id="mobile-nav" data-open={open ? 'true' : 'false'} className="nav-menu">
        <ul className="flex flex-col">
          {navLinksFor(Boolean(user)).map((link) => {
            const current = isCurrentPath(pathname, link.href);
            return (
              <li key={link.label}>
                <SmartLink
                  href={link.href}
                  aria-current={current ? 'page' : undefined}
                  onNavigate={() => setOpen(false)}
                  data-cursor="expand"
                  className="tech-label relative flex items-center justify-between px-5 py-4 text-bone-soft transition-colors duration-300 hover:text-bone"
                >
                  {current && <span className="nav-dot" aria-hidden />}
                  {link.label}
                  <span aria-hidden className="text-ember-bright">
                    &rarr;
                  </span>
                </SmartLink>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
