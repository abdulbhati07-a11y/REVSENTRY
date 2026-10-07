'use client';

import { useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { gsap } from 'gsap';
import { useLenis } from '@/hooks/useLenis';
import { useIsomorphicLayoutEffect } from '@/hooks/useIsomorphicLayoutEffect';
import { useScrollProgress } from '@/hooks/useScrollProgress';
import { CustomCursor } from '@/components/ui/CustomCursor';
import { NoiseOverlay } from '@/components/ui/NoiseOverlay';
import { SmartLink } from '@/components/ui/SmartLink';
import { MobileNav } from '@/components/ui/MobileNav';
import { Logo } from '@/components/ui/Logo';
import { TechnicalLabel } from '@/components/ui/TechnicalLabel';
import { AmbientGrid } from '@/components/motion/AmbientGrid';
import { AuroraField } from '@/components/motion/AuroraField';
import { Magnetic } from '@/components/motion/Magnetic';
import { Reveal } from '@/components/motion/Reveal';
import { SplitText } from '@/components/motion/SplitText';
import { CinematicBackgrounds } from '@/components/motion/CinematicBackgrounds';
import { Footer } from '@/components/sections/Footer';
import { BRAND } from '@/lib/constants';
import { isCurrentPath, navLinksFor } from '@/lib/nav';
import { useAuth } from '@/components/auth/AuthProvider';
import { EASE } from '@/lib/animations';
import { cn } from '@/lib/utils';

/**
 * Shared chrome for the standalone pages (about, how it works, pricing, login,
 * signup, app, alerts, account).
 *
 * Keeps the exact REVSENTRY vibe - deep brown canvas, ember wash, custom
 * cursor, film grain, monospaced technical labels - without mounting the heavy
 * scroll-driven 3D world that lives only on the landing experience. The motion
 * added here (ambient depth planes, a condensing header, the read-progress
 * hairline) is scoped to this component, which the landing page does not use:
 * it renders components/Experience.tsx and its own Navbar instead.
 */
export function PageShell({
  children,
  showFooter = true,
  className,
  ambient = true,
}: {
  children: React.ReactNode;
  showFooter?: boolean;
  className?: string;
  /** Turn off the drifting depth planes on pages that own their background. */
  ambient?: boolean;
}) {
  useLenis();
  const headerRef = useRef<HTMLElement>(null);

  useIsomorphicLayoutEffect(() => {
    const el = headerRef.current;
    if (!el) return;

    // The header enters once, from above, on every page load - the small beat
    // that tells you a new scene has started.
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      gsap.fromTo(
        el,
        { yPercent: -100, opacity: 0 },
        { yPercent: 0, opacity: 1, duration: 1, ease: EASE.expo, delay: 0.1 },
      );
    }

    // Condense past the first bit of scroll. A data attribute rather than React
    // state, so scrolling never re-renders the tree. It lands on the pill, not
    // the header, because the header is now only an inset wrapper — the surface
    // that has to thicken is the capsule inside it.
    //
    // This was a ScrollTrigger with `end: 'max'`, which un-condensed the nav at
    // the exact bottom of every inner page: at maximum scroll the trigger sits
    // past its end, so `onToggle` fired false and the capsule went translucent
    // again over the footer. A boundary comparison has no such edge, and the rAF
    // keeps the write off the scroll thread.
    const pill = el.querySelector<HTMLElement>('.nav-pill');
    let queued = false;
    const sync = () => {
      queued = false;
      if (pill) pill.dataset.scrolled = window.scrollY > 48 ? 'true' : 'false';
    };
    const onScroll = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(sync);
    };
    sync();
    window.addEventListener('scroll', onScroll, { passive: true });

    return () => {
      window.removeEventListener('scroll', onScroll);
      gsap.set(el, { clearProps: 'all' });
    };
  }, []);

  return (
    <>
      <CustomCursor />

      {/* Atmospheric ember wash, matching the landing scene seating. */}
      <div
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            'radial-gradient(90% 60% at 70% 12%, rgb(var(--ember-rgb) / 0.06), transparent 60%)',
        }}
        aria-hidden
      />

      {ambient && <AuroraField />}
      {ambient && <AmbientGrid intensity={0.85} />}
      {ambient && <CinematicBackgrounds />}
      <PageHeader headerRef={headerRef} />

      <main className={cn('relative z-10 min-h-screen pt-16 md:pt-20', className)}>
        {children}
      </main>

      {showFooter && <Footer reveal />}

      <NoiseOverlay />
    </>
  );
}

/** Fixed header: brand, centre nav, CTA, and the read-progress hairline. */
function PageHeader({ headerRef }: { headerRef: React.RefObject<HTMLElement> }) {
  const pathname = usePathname();
  const { user } = useAuth();

  return (
    /* The header carries no padding of its own so the scrim behind the capsule
       can span the full viewport. The inset that lifts the pill off the edges
       lives on the wrapper inside, sized so the pill's lower edge lands within
       the 64px `main` already reserves below it. */
    <header ref={headerRef} className="fixed inset-x-0 top-0 z-50">
      <div className="nav-scrim" aria-hidden />

      <div className="px-4 pt-2.5 sm:px-6 md:pt-3">
        <nav
          data-scrolled="false"
          className="nav-pill mx-auto flex h-14 max-w-[1600px] items-center justify-between pl-5 pr-2 sm:pl-6 sm:pr-2.5 md:h-16"
        >
          <Link
            href="/"
            className="group display relative flex items-center gap-2.5 text-base tracking-wider2 text-bone md:text-lg"
            data-cursor="expand"
          >
            <Logo />
            {BRAND.name}
            <span className="absolute -bottom-1 left-0 h-px w-0 bg-ember transition-[width] duration-500 ease-cinematic group-hover:w-full" />
          </Link>

          <ul className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-7 md:flex lg:gap-9">
            {navLinksFor(Boolean(user)).map((link) => {
              const current = isCurrentPath(pathname, link.href);
              return (
                <li key={link.label}>
                  <SmartLink
                    href={link.href}
                    aria-current={current ? 'page' : undefined}
                    className="tech-label group relative inline-block whitespace-nowrap transition-colors duration-300 hover:text-bone"
                    data-cursor="expand"
                  >
                    {current && <span className="nav-dot" aria-hidden />}
                    {link.label}
                    {/* Hairline that draws in from the left on hover. */}
                    <span className="absolute -bottom-1.5 left-0 h-px w-0 bg-gradient-to-r from-ember to-ember-bright transition-[width] duration-500 ease-cinematic group-hover:w-full" />
                  </SmartLink>
                </li>
              );
            })}
          </ul>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Renders nothing at or above 768px, where the capsule's own links
                are visible. */}
            <MobileNav />
            <Magnetic strength={0.12}>
              <Link
                href="/signup"
                className="group relative inline-flex items-center gap-2 overflow-hidden rounded-full border border-bone/15 px-4 py-2 transition-colors duration-300 hover:border-ember/60"
                data-cursor="expand"
              >
                {/* Ember wash that fills the pill from the left on hover. */}
                <span className="absolute inset-0 -translate-x-full bg-ember/10 transition-transform duration-700 ease-cinematic group-hover:translate-x-0" />
                <span className="tech-label relative text-bone group-hover:text-ember-bright">
                  START FREE
                </span>
                <span className="relative text-ember-bright transition-transform duration-300 group-hover:translate-x-0.5">
                  &rarr;
                </span>
              </Link>
            </Magnetic>
          </div>

          {/* Inside the capsule rather than welded under a full-width bar: with no
              straight edge left to sit on, a full-bleed hairline would float in
              space below the pill. It is inset past the end caps so it runs along
              the flat part of the curve instead of being cut by it. */}
          <ReadProgress />
        </nav>
      </div>
    </header>
  );
}

/**
 * Read-progress hairline pinned to the header's lower edge. Its own component so
 * the per-tick scroll subscription re-renders one element, not the whole page.
 */
function ReadProgress() {
  const progress = useScrollProgress();
  return (
    <div
      className="pointer-events-none absolute inset-x-10 bottom-0 h-px overflow-hidden"
      aria-hidden
    >
      <div
        className="h-full origin-left bg-gradient-to-r from-ember to-ember-bright"
        style={{
          transform: `scaleX(${progress})`,
          boxShadow: progress > 0.01 ? '0 0 10px rgb(var(--ember-rgb) / 0.7)' : 'none',
        }}
      />
    </div>
  );
}

/**
 * Shared page-intro heading block. Now cinematic: the eyebrow fades up, the
 * title drops word-by-word from above its mask and bounces to rest, and the
 * subtitle follows a beat later - the landing hero's cadence, at page scale.
 */
export function PageHeading({
  eyebrow,
  title,
  subtitle,
  align = 'center',
  splitBy = 'word',
  children,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
  align?: 'center' | 'left';
  /** Split the title per character. Reserve for short, poster-sized lines. */
  splitBy?: 'word' | 'char' | 'line';
  children?: React.ReactNode;
}) {
  const centered = align === 'center';
  return (
    <div className={cn('max-w-2xl', centered ? 'mx-auto text-center' : 'text-left')}>
      <Reveal variant="fade" immediate delay={0.15}>
        <TechnicalLabel
          dot
          className={cn('mb-6 text-ember-bright', centered && 'justify-center')}
        >
          {eyebrow}
        </TechnicalLabel>
      </Reveal>

      <h1 className="display text-huge leading-[0.95] text-bone">
        <SplitText text={title} by={splitBy} immediate delay={0.28} drop />
      </h1>

      {subtitle && (
        <Reveal variant="rise" immediate delay={0.5}>
          <p
            className={cn(
              // The landing hero's paragraph steps up to 18px above `sm`; the
              // inner pages were stranded at 16px, which is the one measurable
              // way their intro copy still read smaller than the page it is
              // meant to match. Same step, same breakpoint.
              'mt-6 max-w-md text-base leading-relaxed text-bone-soft sm:text-lg',
              centered && 'mx-auto',
            )}
          >
            {subtitle}
          </p>
        </Reveal>
      )}

      {children}
    </div>
  );
}
