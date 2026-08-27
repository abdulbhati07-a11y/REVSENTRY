'use client';

import { BRAND, NAV_LINKS } from '@/lib/constants';
import { TechnicalLabel } from '@/components/ui/TechnicalLabel';

/** Minimal, elegant footer. */
export function Footer() {
  return (
    <footer className="relative z-10 border-t border-bone/[0.06] bg-ink-900/60 backdrop-blur-sm">
      <div className="mx-auto grid max-w-[1600px] grid-cols-2 gap-10 px-5 py-16 sm:px-8 md:grid-cols-4">
        <div className="col-span-2 md:col-span-1">
          <span className="display text-lg tracking-wider2 text-bone">{BRAND.name}</span>
          <p className="mt-4 max-w-[16rem] text-sm leading-relaxed text-bone-soft">
            {BRAND.tagline}
          </p>
        </div>

        <div>
          <TechnicalLabel className="text-bone-mute">NAVIGATE</TechnicalLabel>
          <ul className="mt-4 flex flex-col gap-2">
            {NAV_LINKS.map((l) => (
              <li key={l.label}>
                <a
                  href={l.href}
                  className="text-sm text-bone-soft transition-colors hover:text-bone"
                  data-cursor="expand"
                >
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <TechnicalLabel className="text-bone-mute">CONNECT</TechnicalLabel>
          <ul className="mt-4 flex flex-col gap-2">
            {['X / TWITTER', 'LINKEDIN', 'GITHUB', 'CONTACT'].map((l) => (
              <li key={l}>
                <a
                  href="#"
                  className="text-sm text-bone-soft transition-colors hover:text-bone"
                  data-cursor="expand"
                >
                  {l}
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <TechnicalLabel dot className="text-bone-soft">
            SYSTEM OPERATIONAL
          </TechnicalLabel>
          <p className="mt-4 text-sm text-bone-mute">
            © {BRAND.year} {BRAND.name}.<br />
            All systems nominal.
          </p>
        </div>
      </div>
    </footer>
  );
}
