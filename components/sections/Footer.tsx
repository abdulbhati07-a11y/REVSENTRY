'use client';

import { BRAND, NAV_LINKS, SOCIAL_LINKS } from '@/lib/constants';
import { SmartLink } from '@/components/ui/SmartLink';
import { TechnicalLabel } from '@/components/ui/TechnicalLabel';
import { useReveal } from '@/hooks/useReveal';

/** The legal documents, listed in the disclosure band below the grid.
 *  Kept local so the footer does not pull the whole LEGAL object into the
 *  client bundle. */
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
          {/* `gap-0` with the spacing moved inside the link, rather than `gap-2`
              around bare inline anchors. The two paint the same column: an
              inline anchor is only as tall as its font's content box — 17px at
              `text-sm` — while the line box around it is 20, and the 8px gap was
              making up the difference. Moving that space into the link's own
              padding keeps the rhythm at 28px to the pixel and turns each entry
              from a 17px tap target into a 28px one that also spans the full
              column width. */}
          <ul className="mt-4 flex flex-col">
            {NAV_LINKS.map((l) => (
              <li key={l.label}>
                <SmartLink
                  href={l.href}
                  className="block py-1 text-sm text-bone-soft transition-colors hover:text-bone"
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
          <ul className="mt-4 flex flex-col">
            {SOCIAL_LINKS.map((l) => {
              // Internal destinations route through SmartLink so they navigate
              // client-side like every other link on the site; external ones stay
              // a plain anchor with the tab-nabbing rel.
              const cls =
                'block py-1 text-sm text-bone-soft transition-colors hover:text-bone';
              return (
                <li key={l.label}>
                  {l.href.startsWith('http') ? (
                    <a
                      href={l.href}
                      target="_blank"
                      rel="noreferrer noopener"
                      className={cls}
                      data-cursor="expand"
                    >
                      {l.label}
                    </a>
                  ) : (
                    <SmartLink href={l.href} className={cls} data-cursor="expand">
                      {l.label}
                    </SmartLink>
                  )}
                </li>
              );
            })}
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
                  /* The legal row has 24px between links but only 8 between
                     wrapped rows, so on a phone — where they do wrap — the
                     vertical pitch was 22px, under the 24px a target needs to
                     stand clear of its neighbour. The padding lifts it to 30. */
                  className="tech-label block py-1 text-bone-mute transition-colors hover:text-bone-soft"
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
