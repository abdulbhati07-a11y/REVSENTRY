import Link from 'next/link';
import { PageShell, PageHeading } from '@/components/ui/PageShell';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { TechnicalLabel } from '@/components/ui/TechnicalLabel';
import { Reveal, RevealGroup } from '@/components/motion/Reveal';
import { Parallax } from '@/components/motion/Parallax';
import { SplitText } from '@/components/motion/SplitText';
import { Magnetic } from '@/components/motion/Magnetic';
import { ScrollRail } from '@/components/motion/ScrollRail';
import { BRAND, FOUNDER } from '@/lib/constants';
import { canonical } from '@/lib/seo';

export const metadata = {
  title: 'REVSENTRY — About',
  description:
    'REVSENTRY is built by Muhammad Abdullah Bhatti — a revenue watchdog for Shopify stores that catches drops the moment they start and explains why.',
  ...canonical('/about'),
};

/**
 * /about — founder + principles.
 *
 * Composition, unique to this page: a left-weighted hero with an oversized
 * ghost monogram drifting behind it, a vertical ember rail that draws itself
 * down the biography, and the founder card and story arriving from opposite
 * sides so the two panels read as closing on each other.
 */
export default function AboutPage() {
  return (
    <PageShell>
      <section className="relative mx-auto w-full max-w-[1600px] px-5 py-24 sm:px-8 md:py-32">
        {/* Ghost monogram — the slowest-moving layer on the page. */}
        <Parallax
          y={-150}
          ariaHidden
          className="pointer-events-none absolute right-0 top-2 select-none"
        >
          <span className="display text-mega leading-none text-bone/[0.022]">MAB</span>
        </Parallax>

        <div className="relative grid grid-cols-1 items-end gap-x-16 lg:grid-cols-[1fr_auto]">
          <PageHeading
            align="left"
            eyebrow="ABOUT · THE PERSON BEHIND IT"
            title={'BUILT BY\nONE OPERATOR.'}
            subtitle={`${BRAND.name} is not a committee product. It is one engineer building the watchdog he wanted to exist for store owners.`}
          />
          <Reveal variant="fade" immediate delay={0.7} className="hidden lg:block">
            <TechnicalLabel className="text-bone-mute">
              EST. {BRAND.year} · ONE ENGINEER · NO COMMITTEE
            </TechnicalLabel>
          </Reveal>
        </div>

        {/* Founder card + story, closing in from either side. */}
        <div className="relative mt-16 grid grid-cols-1 gap-5 lg:grid-cols-3">
          <ScrollRail className="absolute -left-5 top-2 hidden h-[calc(100%-1rem)] lg:block" />

          <Reveal variant="slide-left" className="flex">
            <Magnetic strength={0.045} className="flex w-full">
              <GlassPanel accent hover className="flex w-full flex-col justify-between p-7">
                <div>
                  <TechnicalLabel dot className="text-ember-bright">
                    {FOUNDER.role}
                  </TechnicalLabel>
                  <h2 className="display mt-5 text-2xl leading-tight tracking-wider2 text-bone">
                    {FOUNDER.name}
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-bone-soft">
                    {FOUNDER.location}
                  </p>
                </div>

                <RevealGroup
                  variant="rise"
                  stagger={0.09}
                  className="mt-8 flex flex-col gap-3 border-t border-bone/[0.06] pt-6"
                >
                  <dl className="flex flex-col gap-3">
                    <Row label="BUILDING" value={BRAND.name} />
                    <Row label="FOCUS" value="SHOPIFY REVENUE" />
                    <Row label="SINCE" value={BRAND.year} />
                  </dl>
                </RevealGroup>
              </GlassPanel>
            </Magnetic>
          </Reveal>

          <Reveal variant="slide-right" delay={0.08} className="flex lg:col-span-2">
            <GlassPanel accent hover className="flex w-full flex-col gap-5 p-7">
              <TechnicalLabel className="text-bone-mute">THE STORY</TechnicalLabel>
              <RevealGroup variant="rise" stagger={0.12} className="flex flex-col gap-5">
                {FOUNDER.bio.map((paragraph) => (
                  <p
                    key={paragraph.slice(0, 24)}
                    data-reveal-child
                    className="text-base leading-relaxed text-bone-soft"
                  >
                    {paragraph}
                  </p>
                ))}
              </RevealGroup>
            </GlassPanel>
          </Reveal>
        </div>

        {/* Principles — depth-staggered, columns riding offset parallax planes. */}
        <div className="mt-20">
          <Reveal variant="fade">
            <TechnicalLabel dot className="mb-8 justify-center text-ember-bright">
              HOW THIS PRODUCT IS BUILT
            </TechnicalLabel>
          </Reveal>

          <RevealGroup
            variant="depth"
            stagger={0.11}
            className="grid grid-cols-1 gap-5 sm:grid-cols-2"
          >
            {FOUNDER.principles.map((p, i) => (
              <div key={p.title} data-reveal-child>
                <Parallax y={i % 2 === 0 ? -24 : 16}>
                  <GlassPanel accent hover sheen className="flex flex-col p-6">
                    <span className="display text-sm tracking-wider2 text-bone">{p.title}</span>
                    <p className="mt-2 text-sm leading-relaxed text-bone-soft">{p.body}</p>
                  </GlassPanel>
                </Parallax>
              </div>
            ))}
          </RevealGroup>
        </div>

        {/* Contact / CTA */}
        <div className="mt-20 text-center">
          <h2 className="display text-3xl leading-tight text-bone sm:text-4xl">
            <SplitText text="Questions? Ask directly." />
          </h2>
          <Reveal variant="rise" delay={0.15}>
            <p className="mx-auto mt-4 max-w-md text-base leading-relaxed text-bone-soft">
              Feature requests, edge cases in your store data, or pricing — the founder answers
              the inbox.
            </p>
          </Reveal>
          <RevealGroup
            variant="scale"
            stagger={0.1}
            className="mt-8 flex flex-wrap justify-center gap-4"
          >
            <Magnetic strength={0.2}>
              <a
                href="mailto:support@revsentry.org"
                data-reveal-child
                className="display inline-flex h-12 items-center justify-center gap-2 rounded-full bg-ember px-8 text-[0.78rem] tracking-wider2 text-ember-fg transition-transform duration-300 hover:scale-[1.01]"
                data-cursor="expand"
              >
                GET IN TOUCH →
              </a>
            </Magnetic>
            <Magnetic strength={0.2}>
              <Link
                href="/how-it-works"
                data-reveal-child
                className="display inline-flex h-12 items-center justify-center rounded-full border border-bone/15 px-8 text-[0.78rem] tracking-wider2 text-bone transition-colors hover:border-ember/60"
                data-cursor="expand"
              >
                HOW IT WORKS
              </Link>
            </Magnetic>
          </RevealGroup>
        </div>
      </section>
    </PageShell>
  );
}

/** One line of the founder card's specification list. */
function Row({ label, value }: { label: string; value: string | number }) {
  return (
    <div data-reveal-child className="flex items-baseline justify-between gap-4">
      <dt className="tech-label text-bone-mute">{label}</dt>
      <dd className="display text-sm tracking-wider2 text-bone">{value}</dd>
    </div>
  );
}
