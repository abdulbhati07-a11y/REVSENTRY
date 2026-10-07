import Link from 'next/link';
import { Github, LifeBuoy, Mail, Receipt, ShieldCheck } from 'lucide-react';
import { PageShell, PageHeading } from '@/components/ui/PageShell';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { TechnicalLabel } from '@/components/ui/TechnicalLabel';
import { Reveal, RevealGroup } from '@/components/motion/Reveal';
import { Magnetic } from '@/components/motion/Magnetic';
import { ShineSweep } from '@/components/motion/ShineSweep';
import { SOCIAL_LINKS } from '@/lib/constants';
import { LEGAL } from '@/lib/legal';
import { canonical } from '@/lib/seo';

export const metadata = {
  title: `Contact — ${LEGAL.product}`,
  description: `How to reach the people who build ${LEGAL.product}: support, billing, legal and privacy notices, and where to report a security problem.`,
  ...canonical('/contact'),
};

const MAILTO = `mailto:${LEGAL.contactEmail}`;

/** Read from the shared list rather than retyped, so the footer's link and the
 *  one on this page can never drift apart. */
const GITHUB = SOCIAL_LINKS.find((l) => l.label === 'GITHUB')?.href;

const ROUTES = [
  {
    icon: LifeBuoy,
    title: 'PRODUCT SUPPORT',
    body: 'A store that will not connect, an alert that never arrived, a figure that looks wrong. Start here — and if the answer is already written down, the support page will usually get you there faster.',
    link: { label: 'OPEN SUPPORT', href: '/support' },
  },
  {
    icon: Receipt,
    title: 'BILLING, INVOICES & REFUNDS',
    body: 'Payments are handled by Paddle, our merchant of record. Paddle is the seller on your card statement, issues your invoices and receipts, and processes any refund. We can point you at the right place, but only Paddle can act on the payment itself.',
    link: { label: 'REFUND POLICY', href: '/refunds' },
  },
  {
    icon: ShieldCheck,
    title: 'LEGAL, PRIVACY & SECURITY',
    body: 'Data requests, privacy notices, and anything you believe is a security problem in the service. Please write to us before testing anything against the live service — we would rather hear about it than have you probe it.',
    link: { label: 'PRIVACY POLICY', href: '/privacy' },
  },
];

const INCLUDE = [
  'The email address on your account, so we can find you.',
  'Your store domain, if the question is about one store in particular.',
  'What you expected to happen, and what happened instead.',
  'When it started — a rough date and time is enough.',
  'A screenshot, if the problem is something you can see.',
];

export default function ContactPage() {
  return (
    <PageShell>
      <section className="relative mx-auto w-full max-w-[1600px] px-5 py-24 sm:px-8 md:py-32">
        <PageHeading
          eyebrow="CONTACT · REACH THE OPERATOR"
          title="TALK TO US."
          subtitle={`There is no phone line and no live chat. Email is the channel, and it reaches the person who builds ${LEGAL.product}.`}
        />

        {/* The address itself, as the page's one loud element. Deliberately set
            in body type rather than `display`: that class is uppercase, and an
            email address should be shown exactly as it is typed. */}
        <Reveal variant="rise" immediate delay={0.62}>
          <div className="mx-auto mt-12 flex max-w-xl flex-col items-center gap-4">
            <a
              href={MAILTO}
              className="text-center text-lg tracking-tight text-bone underline decoration-ember/40 decoration-1 underline-offset-[6px] transition-colors hover:decoration-ember sm:text-2xl"
              data-cursor="expand"
            >
              {LEGAL.contactEmail}
            </a>

            <Magnetic strength={0.2}>
              <a
                href={MAILTO}
                className="display inline-flex h-12 items-center justify-center gap-2 rounded-full bg-ember px-8 text-[0.78rem] tracking-wider2 text-ember-fg transition-transform duration-300 hover:scale-[1.01]"
                data-cursor="expand"
              >
                <Mail size={16} />
                SEND AN EMAIL
              </a>
            </Magnetic>

            <p className="text-sm text-bone-mute">
              One address for support, billing, legal and privacy notices.
            </p>
          </div>
        </Reveal>
      </section>

      {/* What the address is for — three panels, staggered. */}
      <section className="relative mx-auto w-full max-w-[1600px] px-5 pb-24 sm:px-8 md:pb-32">
        <Reveal variant="fade">
          <TechnicalLabel dot className="mb-8 justify-center text-ember-bright">
            WHAT TO WRITE ABOUT
          </TechnicalLabel>
        </Reveal>

        <RevealGroup
          variant="pop"
          perChild
          stagger={0.11}
          className="grid grid-cols-1 gap-5 md:grid-cols-3"
        >
          {ROUTES.map(({ icon: Icon, title, body, link }) => (
            <GlassPanel
              key={title}
              data-reveal-child
              accent
              hover
              sheen
              className="group flex flex-col p-6"
            >
              <ShineSweep />
              <Icon
                size={18}
                className="text-ember-bright transition-transform duration-700 ease-cinematic group-hover:scale-110"
              />
              <span className="display mt-4 text-sm tracking-wider2 text-bone">{title}</span>
              <p className="mt-2 text-base leading-relaxed text-bone-soft">{body}</p>
              <Link
                href={link.href}
                className="tech-label mt-6 inline-flex items-center gap-2 text-ember-bright transition-colors hover:text-bone"
                data-cursor="expand"
              >
                {link.label} <span aria-hidden>&rarr;</span>
              </Link>
            </GlassPanel>
          ))}
        </RevealGroup>

        {/* What makes a report actionable, and the operator details Paddle's
            seller requirements and consumer law both expect to be reachable. */}
        <div className="mt-20 grid grid-cols-1 gap-5 lg:grid-cols-[1.15fr_1fr]">
          <Reveal variant="rise">
            <GlassPanel className="h-full p-7">
              <TechnicalLabel className="text-bone-mute">WHAT TO INCLUDE</TechnicalLabel>
              <p className="mt-4 text-base leading-relaxed text-bone-soft">
                Nothing here is mandatory, but a message with these in it usually gets solved in
                one exchange instead of three.
              </p>
              <ul className="mt-5 flex flex-col gap-3">
                {INCLUDE.map((item) => (
                  <li key={item} className="flex gap-3 text-sm leading-relaxed text-bone-soft">
                    <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-ember" aria-hidden />
                    {item}
                  </li>
                ))}
              </ul>
            </GlassPanel>
          </Reveal>

          <Reveal variant="rise" delay={0.12}>
            <GlassPanel className="h-full p-7">
              <TechnicalLabel className="text-bone-mute">OPERATOR DETAILS</TechnicalLabel>
              <dl className="mt-4 flex flex-col gap-3 text-sm leading-relaxed">
                <div>
                  <dt className="text-bone-mute">Operated by</dt>
                  <dd className="text-bone-soft">
                    {LEGAL.operator} — {LEGAL.operatorDescriptor}
                  </dd>
                </div>
                <div>
                  <dt className="text-bone-mute">Postal address</dt>
                  <dd className="text-bone-soft">{LEGAL.operatorAddress}</dd>
                </div>
                <div>
                  <dt className="text-bone-mute">Governing law</dt>
                  <dd className="text-bone-soft">{LEGAL.jurisdiction}</dd>
                </div>
              </dl>

              <p className="mt-5 text-sm leading-relaxed text-bone-mute">
                These are the same details published in our{' '}
                <Link
                  href="/terms"
                  className="text-bone-soft underline decoration-bone/25 underline-offset-4 transition-colors hover:text-bone"
                  data-cursor="expand"
                >
                  Terms of Service
                </Link>
                .
              </p>

              {GITHUB && (
                <a
                  href={GITHUB}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="mt-6 inline-flex items-center gap-2 rounded-full border border-bone/15 px-4 py-2 text-bone transition-colors duration-300 hover:border-ember/60"
                  data-cursor="expand"
                >
                  <Github size={15} className="text-ember-bright" />
                  <span className="tech-label">REPORT A BUG ON GITHUB</span>
                </a>
              )}
            </GlassPanel>
          </Reveal>
        </div>
      </section>
    </PageShell>
  );
}
