import Link from 'next/link';
import { PageShell } from '@/components/ui/PageShell';
import { TechnicalLabel } from '@/components/ui/TechnicalLabel';
import { Reveal } from '@/components/motion/Reveal';
import { SplitText } from '@/components/motion/SplitText';
import { LEGAL } from '@/lib/legal';

/**
 * Shared chrome for the legal documents (Terms, Privacy, Refunds).
 *
 * These pages deliberately use a calmer header than the marketing pages: the
 * title is set at document scale rather than poster scale, and everything
 * around it is back at the restrained cadence. The title itself is the one
 * exception - it drops in like every other page's, because the drop is what
 * marks a page arriving and leaving these three out gave the site two
 * different entrances.
 *
 * The contents list is a real in-page nav with anchor links, so the documents
 * stay navigable without JavaScript and remain readable when printed.
 */

export interface LegalSectionMeta {
  id: string;
  title: string;
}

const linkClass =
  'text-bone-soft underline decoration-bone/20 underline-offset-4 transition-colors hover:text-ember-bright hover:decoration-ember/60';

export function LegalDoc({
  eyebrow,
  title,
  summary,
  sections,
  children,
}: {
  eyebrow: string;
  title: string;
  summary: string;
  sections: readonly LegalSectionMeta[];
  children: React.ReactNode;
}) {
  return (
    <PageShell>
      <article className="mx-auto w-full max-w-[1600px] px-5 py-24 sm:px-8 md:py-32">
        <header className="max-w-3xl">
          <Reveal variant="fade" immediate>
            <TechnicalLabel dot className="mb-6 text-ember-bright">
              {eyebrow}
            </TechnicalLabel>
          </Reveal>

          <h1 className="display text-4xl leading-[1.05] text-bone sm:text-5xl">
            <SplitText text={title} by="word" immediate delay={0.1} drop />
          </h1>

          <Reveal variant="fade" immediate delay={0.2}>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-bone-soft">{summary}</p>
          </Reveal>

          <dl className="mt-10 flex flex-wrap gap-x-8 gap-y-3 border-t border-bone/10 pt-6 text-xs text-bone-mute">
            <div className="flex gap-2">
              <dt className="tech-label">EFFECTIVE</dt>
              <dd>{LEGAL.effective}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="tech-label">LAST UPDATED</dt>
              <dd>{LEGAL.updated}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="tech-label">CONTACT</dt>
              <dd>
                <a href={`mailto:${LEGAL.contactEmail}`} className={linkClass}>
                  {LEGAL.contactEmail}
                </a>
              </dd>
            </div>
          </dl>
        </header>

        <div className="mt-16 grid gap-14 lg:grid-cols-[minmax(0,1fr)_15rem] lg:gap-20">
          <div className="max-w-3xl space-y-12">{children}</div>

          <nav aria-label="On this page" className="hidden lg:block">
            <div className="sticky top-28 border-l border-bone/10 pl-5">
              <p className="tech-label mb-4 text-bone-mute">ON THIS PAGE</p>
              <ul className="space-y-2.5 text-xs leading-snug">
                {sections.map((section) => (
                  <li key={section.id}>
                    <a
                      href={`#${section.id}`}
                      className="text-bone-mute transition-colors hover:text-ember-bright"
                    >
                      {section.title}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </nav>
        </div>

        <footer className="mt-20 max-w-3xl border-t border-bone/10 pt-8 text-xs leading-relaxed text-bone-mute">
          <p>
            This document forms part of your agreement with {LEGAL.operator} relating to{' '}
            {LEGAL.product}. Read it together with our{' '}
            <Link href="/terms" className={linkClass}>
              Terms of Service
            </Link>
            ,{' '}
            <Link href="/privacy" className={linkClass}>
              Privacy Policy
            </Link>{' '}
            and{' '}
            <Link href="/refunds" className={linkClass}>
              Refund Policy
            </Link>
            .
          </p>
        </footer>
      </article>
    </PageShell>
  );
}

/** One numbered clause group. `scroll-mt` keeps headings clear of the fixed header. */
export function LegalSection({
  id,
  n,
  title,
  children,
}: {
  id: string;
  n: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-28">
      <h2 className="display flex items-baseline gap-3 text-xl text-bone sm:text-2xl">
        <span className="tech-label shrink-0 text-ember-bright">{n}</span>
        <span>{title}</span>
      </h2>
      <div className="mt-4 space-y-4 text-sm leading-relaxed text-bone-soft">{children}</div>
    </section>
  );
}

/** A sub-heading inside a clause, for clauses that need internal structure. */
export function LegalSub({ children }: { children: React.ReactNode }) {
  return <h3 className="tech-label pt-2 text-bone">{children}</h3>;
}

/** Bulleted list, styled to match the rest of the site. */
export function LegalList({ children }: { children: React.ReactNode }) {
  return <ul className="list-disc space-y-2 pl-5 [&_li]:marker:text-ember-bright/60">{children}</ul>;
}

/** Internal or external link in body copy. */
export function LegalLink({
  href,
  children,
  external,
}: {
  href: string;
  children: React.ReactNode;
  external?: boolean;
}) {
  if (external) {
    return (
      <a href={href} target="_blank" rel="noreferrer noopener" className={linkClass}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={linkClass}>
      {children}
    </Link>
  );
}

/** Shared cell styling for the processor tables. */
export const tableClass = 'w-full border-collapse text-left text-xs';
export const thClass = 'tech-label border-b border-bone/15 py-2 pr-4 align-top text-bone-mute';
export const tdClass = 'border-b border-bone/10 py-3 pr-4 align-top text-bone-soft';
