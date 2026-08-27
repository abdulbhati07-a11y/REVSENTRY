import Link from 'next/link';
import { Activity, BellRing, Brain, Cable, Gauge, ShieldCheck } from 'lucide-react';
import { PageShell, PageHeading } from '@/components/ui/PageShell';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { TechnicalLabel } from '@/components/ui/TechnicalLabel';
import { HOW_IT_WORKS } from '@/lib/constants';

export const metadata = {
  title: 'REVSENTRY — How it works',
  description:
    'How REVSENTRY watches your Shopify revenue: real-time drop detection, AI cause analysis, and instant Slack, email and SMS alerts.',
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
 * /how-it-works — marketing explainer in the exact REVSENTRY vibe. Pure content,
 * no new mechanics; reuses PageShell chrome, GlassPanels and the HOW_IT_WORKS
 * steps so it reads as a native part of the site.
 */
export default function HowItWorksPage() {
  return (
    <PageShell>
      <section className="mx-auto w-full max-w-[1600px] px-5 py-24 sm:px-8 md:py-32">
        <PageHeading
          eyebrow="HOW IT WORKS · END TO END"
          title="FROM SIGNAL TO FIX."
          subtitle="REVSENTRY turns every sale into a signal, catches the drop the moment it starts, explains why, and tells you what to do — before it costs real money."
        />

        {/* Three-step flow */}
        <div className="mt-16 grid grid-cols-1 gap-5 md:grid-cols-3">
          {HOW_IT_WORKS.map((s) => (
            <GlassPanel key={s.step} accent className="flex flex-col p-7">
              <span className="display text-3xl text-ember-bright">{s.step}</span>
              <span className="display mt-3 text-lg tracking-wider2 text-bone">{s.title}</span>
              <p className="mt-2 text-sm leading-relaxed text-bone-soft">{s.body}</p>
            </GlassPanel>
          ))}
        </div>

        {/* Capability grid */}
        <div className="mt-20">
          <TechnicalLabel dot className="mb-8 justify-center text-ember-bright">
            EVERYTHING IN THE BOX
          </TechnicalLabel>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {CAPABILITIES.map(({ icon: Icon, title, body }) => (
              <GlassPanel key={title} accent className="flex flex-col p-6">
                <Icon size={18} className="text-ember-bright" />
                <span className="display mt-4 text-sm tracking-wider2 text-bone">{title}</span>
                <p className="mt-2 text-sm leading-relaxed text-bone-soft">{body}</p>
              </GlassPanel>
            ))}
          </div>
        </div>

        {/* CTA */}
        <div className="mt-20 text-center">
          <h2 className="display text-3xl leading-tight text-bone sm:text-4xl">
            Never miss a drop.
          </h2>
          <div className="mt-8 flex flex-wrap justify-center gap-4">
            <Link
              href="/signup"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-ember px-8 display text-[0.78rem] tracking-wider2 text-ink-900 transition-transform duration-300 hover:scale-[1.01]"
              data-cursor="expand"
            >
              START FREE →
            </Link>
            <Link
              href="/pricing"
              className="inline-flex h-12 items-center justify-center rounded-full border border-bone/15 px-8 display text-[0.78rem] tracking-wider2 text-bone transition-colors hover:border-ember/60"
              data-cursor="expand"
            >
              SEE PRICING
            </Link>
          </div>
        </div>
      </section>
    </PageShell>
  );
}
