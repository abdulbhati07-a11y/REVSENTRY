'use client';

import { BRAND, NAV_LINKS, SOCIAL_LINKS } from '@/lib/constants';
import { SmartLink } from '@/components/ui/SmartLink';
import { TechnicalLabel } from '@/components/ui/TechnicalLabel';
import { useReveal } from '@/hooks/useReveal';

/** The legal documents. Feeds both the NAVIGATE list and the disclosure band
 *  below the grid, so the labels and targets cannot drift apart. Kept local so
 *  the footer does not pull the whole LEGAL object into the client bundle. */
const LEGAL_LINKS = [
  { label: 'TERMS', href: '/terms' },
  { label: 'PRIVACY', href: '/privacy' },
  { label: 'REFUNDS', href: '/refunds' },
] as const;

/**
 * Minimal, elegant footer.
 *
 * `reveal` is opt-in: the inner pages (via PageShell) stagger the columns up as
 * the footer scrolls into view, while the landing experience keeps the footer
 * exactly as it was - its scroll is already carrying a full 3D scene, and one
 * more timeline at the very bottom of that sequence is noise.
 */
export function Footer({ reveal = false }: { reveal?: boolean }) {
  const ref = useReveal<HTMLElement>({ variant: 'rise', disabled: !reveal, start: 'top 92%' });

  return (
    <footer
      ref={ref}
      className="relative z-10 border-t border-bone/[0.06] bg-ink-900/60 backdrop-blur-sm"
    >
      <div className="mx-auto grid max-w-[1600px] grid-cols-2 gap-10 px-5 py-16 sm:px-8 md:grid-cols-4">
        <div data-reveal-child className="col-span-2 md:col-span-1">
          <span className="display text-lg tracking-wider2 text-bone">{BRAND.name}</span>
          <p className="mt-4 max-w-[16rem] text-sm leading-relaxed text-bone-soft">
            {BRAND.tagline}
          </p>
        </div>

        <div data-reveal-child>
          <TechnicalLabel className="text-bone-mute">NAVIGATE</TechnicalLabel>
          <ul className="mt-4 flex flex-col gap-2">
            {NAV_LINKS.map((l) => (
              <li key={l.label}>
                <SmartLink
                  href={l.href}
                  className="text-sm text-bone-soft transition-colors hover:text-bone"
                  data-cursor="expand"
                >
                  {l.label}
                </SmartLink>
              </li>
            ))}

            {/* Appended to the same list rather than given a column of its own:
                the grid is 4 columns, and a fifth would reflow the three
                beside it. Same SmartLink and same classes as the links above,
                so they read as one navigation list. */}
            {LEGAL_LINKS.map((l) => (
              <li key={l.href}>
                <SmartLink
                  href={l.href}
                  className="text-sm text-bone-soft transition-colors hover:text-bone"
                  data-cursor="expand"
                >
                  {l.label}
                </SmartLink>
              </li>
            ))}
          </ul>
        </div>

        <div data-reveal-child>
          <TechnicalLabel className="text-bone-mute">CONNECT</TechnicalLabel>
          <ul className="mt-4 flex flex-col gap-2">
            {SOCIAL_LINKS.map((l) => (
              <li key={l.label}>
                <a
                  href={l.href}
                  target={l.href.startsWith('http') ? '_blank' : undefined}
                  rel={l.href.startsWith('http') ? 'noreferrer noopener' : undefined}
                  className="text-sm text-bone-soft transition-colors hover:text-bone"
                  data-cursor="expand"
                >
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div data-reveal-child>
          <TechnicalLabel dot className="text-bone-soft">
            SYSTEM OPERATIONAL
          </TechnicalLabel>
          <p className="mt-4 text-sm text-bone-mute">
            © {BRAND.year} {BRAND.name}.<br />
            All systems nominal.
          </p>
        </div>
      </div>

      {/* Legal row. Appended as its own full-width band rather than a fifth
          column: the grid above is 4 columns and widening it would reflow the
          existing links, which is a change nothing here asks for. */}
      <div className="border-t border-bone/[0.06]">
        <div className="mx-auto flex max-w-[1600px] flex-col gap-3 px-5 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <ul className="flex flex-wrap items-center gap-x-6 gap-y-2">
            {LEGAL_LINKS.map((l) => (
              <li key={l.href}>
                <SmartLink
                  href={l.href}
                  className="tech-label text-bone-mute transition-colors hover:text-bone-soft"
                  data-cursor="expand"
                >
                  {l.label}
                </SmartLink>
              </li>
            ))}
          </ul>

          <p className="text-xs leading-relaxed text-bone-mute">
            Payments processed by Paddle.com, our merchant of record.
          </p>
        </div>
      </div>
    </footer>
  );
}
