'use client';

import Link from 'next/link';
import { useLenis } from '@/hooks/useLenis';
import { CustomCursor } from '@/components/ui/CustomCursor';
import { NoiseOverlay } from '@/components/ui/NoiseOverlay';
import { TechnicalLabel } from '@/components/ui/TechnicalLabel';
import { Footer } from '@/components/sections/Footer';
import { BRAND, NAV_LINKS } from '@/lib/constants';
import { cn } from '@/lib/utils';

/**
 * Shared chrome for the standalone pages (pricing, login, signup, app).
 * Keeps the exact REVSENTRY vibe — near-black canvas, ember wash, custom
 * cursor, film grain, monospaced technical labels — without mounting the heavy
 * scroll-driven 3D world that lives only on the landing experience.
 */
export function PageShell({
  children,
  showFooter = true,
  className,
}: {
  children: React.ReactNode;
  showFooter?: boolean;
  className?: string;
}) {
  useLenis();

  return (
    <>
      <CustomCursor />

      {/* Atmospheric ember wash, matching the landing scene seating. */}
      <div
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            'radial-gradient(90% 60% at 70% 12%, rgba(255,106,0,0.06), transparent 60%)',
        }}
        aria-hidden
      />

      <header className="fixed inset-x-0 top-0 z-50 border-b border-bone/5 bg-ink-900/50 backdrop-blur-md">
        <nav className="mx-auto flex h-16 max-w-[1600px] items-center justify-between px-5 sm:px-8 md:h-20">
          <Link
            href="/"
            className="display text-base tracking-wider2 text-bone md:text-lg"
            data-cursor="expand"
          >
            {BRAND.name}
          </Link>

          <ul className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-9 md:flex">
            {NAV_LINKS.map((link) => (
              <li key={link.label}>
                <Link
                  href={link.href}
                  className="tech-label transition-colors duration-300 hover:text-bone"
                  data-cursor="expand"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>

          <Link
            href="/signup"
            className="group inline-flex items-center gap-2 rounded-full border border-bone/15 px-4 py-2 transition-colors duration-300 hover:border-ember/60"
            data-cursor="expand"
          >
            <span className="tech-label text-bone group-hover:text-ember-bright">
              START FREE
            </span>
            <span className="text-ember transition-transform duration-300 group-hover:translate-x-0.5">
              →
            </span>
          </Link>
        </nav>
      </header>

      <main className={cn('relative z-10 min-h-screen pt-16 md:pt-20', className)}>
        {children}
      </main>

      {showFooter && <Footer />}

      <NoiseOverlay />
    </>
  );
}

/** Small shared page-intro heading block, reused across the standalone pages. */
export function PageHeading({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <TechnicalLabel dot className="mb-6 justify-center text-ember-bright">
        {eyebrow}
      </TechnicalLabel>
      <h1 className="display text-huge leading-[0.95] text-bone">{title}</h1>
      {subtitle && (
        <p className="mx-auto mt-6 max-w-md text-base leading-relaxed text-bone-soft">
          {subtitle}
        </p>
      )}
    </div>
  );
}
