import Link from 'next/link';
import { Activity, BellRing, Brain, Cable, Gauge, ShieldCheck } from 'lucide-react';
import { PageShell, PageHeading } from '@/components/ui/PageShell';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { TechnicalLabel } from '@/components/ui/TechnicalLabel';
import { Reveal, RevealGroup } from '@/components/motion/Reveal';
import { Parallax } from '@/components/motion/Parallax';
import { ScrollSection } from '@/components/motion/ScrollSection';
import { SplitText } from '@/components/motion/SplitText';
import { ShineSweep } from '@/components/motion/ShineSweep';
import { Magnetic } from '@/components/motion/Magnetic';
import { HOW_IT_WORKS } from '@/lib/constants';
import { canonical } from '@/lib/seo';

export const metadata = {
  title: 'REVSENTRY — How it works',
  description:
    'How REVSENTRY watches your Shopify revenue: real-time drop detection, AI cause analysis, and instant Slack, email and SMS alerts.',
  ...canonical('/how-it-works'),
};

const CAPABILITIES = [
  {
    icon: Activity,
    title: 'ALWAYS-ON MONITORING',
    body: 'Revenue, orders, conversion, refunds and ad spend are aggregated to a daily baseline and watched around the clock — no dashboards to babysit.',
  },
  {
    icon: Gauge,
    title: 'DROP DETECTION',
    body: 'Each metric is compared to its trailing 7-day baseline. Move past your threshold in the harmful direction and REVSENTRY trips — warn and critical tiers included.',
  },
  {
    icon: Brain,
    title: 'AI CAUSE ANALYSIS',
    body: 'Every alert arrives explained: the most likely cause, a confidence score, and a concrete recommended fix. A deterministic engine backs it up when AI is off.',
  },
  {
    icon: BellRing,
    title: 'INSTANT ALERTS',
    body: 'Drops become alerts in Slack, email and SMS the moment they start — routed per plan, deduplicated so you are never spammed.',
  },
  {
    icon: Cable,
    title: 'ONE-CLICK SHOPIFY',
    body: 'Secure read-only OAuth. Orders, checkouts and refunds ingest automatically, and webhooks keep the picture live between sweeps.',
  },
  {
    icon: ShieldCheck,
    title: 'SET YOUR SENSITIVITY',
    body: 'Tune the drop threshold per store from your account. Tighter for high-volume stores, looser for spiky ones — you stay in control.',
  },
];

/**
 * /how-it-works — the explainer, and the one inner page where pinning genuinely
 * earns its keep: the three-step flow is a sequence, so the section holds still
 * while the reader advances through it, exactly like the landing page's system
 * walkthrough. Everything below the pin returns to normal document flow.
 */
export default function HowItWorksPage() {
  return (
    <PageShell>
      <section className="relative mx-auto w-full max-w-[1600px] px-5 py-24 sm:px-8 md:py-32">
        <PageHeading
          eyebrow="HOW IT WORKS · END TO END"
          title="FROM SIGNAL TO FIX."
          subtitle="REVSENTRY turns every sale into a signal, catches the drop the moment it starts, explains why, and tells you what to do — before it costs real money."
        />
      </section>

      {/* Pinned three-step narrative. */}
      <ScrollSection
        pin
        steps
        exposeProgress
        length="+=220%"
        className="mx-auto w-full max-w-[1600px] overflow-hidden px-5 sm:px-8"
      >
        {/* Oversized numeral plane drifting behind the sequence. */}
        <Parallax
          y={-120}
          ariaHidden
          className="pointer-events-none absolute -left-4 top-6 select-none"
        >
          <span className="display text-mega leading-none text-bone/[0.02]">03</span>
        </Parallax>

        <div className="relative grid min-h-[70vh] grid-cols-1 items-center gap-10 py-16 lg:grid-cols-[minmax(0,22rem)_1fr] lg:gap-16">
          <div className="relative">
            <TechnicalLabel dot className="text-ember-bright">
              THE PIPELINE · THREE MOVES
            </TechnicalLabel>
            <h2 className="display mt-5 text-4xl leading-[1.05] tracking-wider2 text-bone sm:text-5xl">
              <SplitText text={'ONE LOOP,\nRUNNING\nALL DAY.'} by="line" />
            </h2>
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-bone-soft">
              Ingest, detect, explain. The loop never idles, so a drop that starts at 03:14
              does not wait for your morning coffee to be noticed.
            </p>

            {/* Progress spine, driven by the section's own --progress property. */}
            <div className="mt-8 h-px w-full overflow-hidden bg-bone/[0.07] relative" aria-hidden>
              <div
                className="h-full origin-left bg-gradient-to-r from-ember to-ember-bright"
                style={{ 
                  transform: 'scaleX(var(--progress, 1))',
                  boxShadow: '0 0 12px rgb(var(--ember-rgb) / 0.9)'
                }}
              />
            </div>
          </div>

          <RevealGroup
            variant="rise"
            perChild
            stagger={0.15}
            className="grid grid-cols-1 gap-5 md:grid-cols-3"
          >
            {HOW_IT_WORKS.map((s, i) => (
              <GlassPanel
                key={s.step}
                data-step
                data-reveal-child
                accent
                hover
                sheen
                className="group flex flex-col p-7 transition-[border-color,transform] duration-700 data-[active=true]:border-ember/30 data-[active=true]:-translate-y-2"
              >
                {/* These three are frozen by the pin, so they cannot scrub
                    against their own travel — the band runs off the section's
                    progress instead, one card after another. */}
                <ShineSweep mode="progress" phase={i * 0.22} />
                <span className="display text-3xl text-ember-bright">{s.step}</span>
                <span className="display mt-3 text-lg tracking-wider2 text-bone">{s.title}</span>
                <p className="mt-2 text-sm leading-relaxed text-bone-soft">{s.body}</p>
                {/* Draws across while this step is the active one. */}
                <span
                  className="mt-6 h-px w-0 bg-ember/70 transition-[width] duration-700 ease-cinematic group-data-[active=true]:w-full"
                  style={{ boxShadow: '0 0 8px rgb(var(--ember-rgb) / 0.6)' }}
                  aria-hidden
                />
              </GlassPanel>
            ))}
          </RevealGroup>
        </div>
      </ScrollSection>

      <section className="relative mx-auto w-full max-w-[1600px] px-5 pb-24 sm:px-8 md:pb-32">
        {/* Capability grid — the widest fan-out on the site, so it arrives as a
            soft-focus cascade rather than six identical cards popping in. */}
        <div className="mt-24">
          <Reveal variant="fade">
            <TechnicalLabel dot className="mb-8 justify-center text-ember-bright">
              EVERYTHING IN THE BOX
            </TechnicalLabel>
          </Reveal>

          <RevealGroup
            variant="pop"
            perChild
            stagger={0.11}
            className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
          >
            {CAPABILITIES.map(({ icon: Icon, title, body }) => (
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
                {/* Body copy at the landing page's section-prose step (16px), not
                    the 14px these cards were stranded on. */}
                <p className="mt-2 text-base leading-relaxed text-bone-soft">{body}</p>
              </GlassPanel>
            ))}
          </RevealGroup>
        </div>

        {/* CTA */}
        <div className="mt-20 text-center">
          <h2 className="display text-3xl leading-tight text-bone sm:text-4xl">
            <SplitText text="Never miss a drop." />
          </h2>
          <RevealGroup
            variant="scale"
            stagger={0.1}
            className="mt-8 flex flex-wrap justify-center gap-4"
          >
            <Magnetic strength={0.2}>
              <Link
                href="/signup"
                data-reveal-child
                className="display inline-flex h-12 items-center justify-center gap-2 rounded-full bg-ember px-8 text-[0.78rem] tracking-wider2 text-ember-fg transition-transform duration-300 hover:scale-[1.01]"
                data-cursor="expand"
              >
                START FREE →
              </Link>
            </Magnetic>
            <Magnetic strength={0.2}>
              <Link
                href="/pricing"
                data-reveal-child
                className="display inline-flex h-12 items-center justify-center rounded-full border border-bone/15 px-8 text-[0.78rem] tracking-wider2 text-bone transition-colors hover:border-ember/60"
                data-cursor="expand"
              >
                SEE PRICING
              </Link>
            </Magnetic>
          </RevealGroup>
        </div>
      </section>
    </PageShell>
  );
}
