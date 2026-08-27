'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check } from 'lucide-react';
import { PageShell, PageHeading } from '@/components/ui/PageShell';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { MagneticButton } from '@/components/ui/MagneticButton';
import { TechnicalLabel } from '@/components/ui/TechnicalLabel';
import { Reveal, RevealGroup } from '@/components/motion/Reveal';
import { Parallax } from '@/components/motion/Parallax';
import { PRICING } from '@/lib/constants';
import { cn } from '@/lib/utils';

/**
 * PRICING — three sellable tiers in the REVSENTRY vibe. Each CTA starts Stripe
 * Checkout via /api/stripe/checkout: signed-in users go straight to a hosted
 * checkout with a 14-day trial; anyone else (or a server without billing keys)
 * is routed to signup to create an account first.
 *
 * Motion: the three tiers arrive on a depth stagger against a slow ember bloom,
 * and each card's feature list cascades once the card itself has landed. The
 * grid targets `data-reveal-card` rather than the default child marker so the
 * per-card lists stay under their own trigger instead of being swept up by the
 * grid's.
 */
export default function PricingPage() {
  const router = useRouter();
  const [pending, setPending] = useState<string | null>(null);

  async function startCheckout(plan: string) {
    if (pending) return;
    setPending(plan);
    try {
      const res = await fetch('/api/stripe/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ plan }),
      });
      if (res.status === 401) {
        // Not signed in — create an account, then they can subscribe.
        router.push('/signup');
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.url) {
        window.location.href = data.url;
        return;
      }
      // Billing not configured or transient error — fall back to signup.
      router.push('/signup');
    } catch {
      router.push('/signup');
    } finally {
      setPending(null);
    }
  }

  return (
    <PageShell>
      <section className="relative mx-auto w-full max-w-[1600px] px-5 py-24 sm:px-8 md:py-32">
        {/* Ember bloom seated behind the tiers, drifting against the scroll. */}
        <Parallax
          y={-90}
          ariaHidden
          className="pointer-events-none absolute inset-x-0 top-[38%] mx-auto h-[26rem] max-w-3xl"
        >
          <div
            className="h-full w-full"
            style={{
              background:
                'radial-gradient(50% 50% at 50% 50%, rgba(255,106,0,0.10), transparent 70%)',
            }}
          />
        </Parallax>

        <PageHeading
          eyebrow="PRICING · SIMPLE & HONEST"
          title="PRICED TO PAY FOR ITSELF."
          subtitle="One caught revenue drop covers the plan. Start free — connect your store in a click, no card required."
        />

        <RevealGroup
          variant="depth"
          childSelector="[data-reveal-card]"
          stagger={0.12}
          className="relative mt-16 grid grid-cols-1 gap-5 lg:grid-cols-3"
        >
          {PRICING.map((tier) => (
            <div key={tier.name} data-reveal-card className="flex">
              <GlassPanel
                accent
                hover
                sheen
                glow={tier.highlight}
                className={cn(
                  'flex w-full flex-col p-7',
                  // The popular tier stands taller than its neighbours. Height,
                  // not a transform, so it never fights the hover lift.
                  tier.highlight && 'ring-1 ring-ember/40 lg:-my-3 lg:py-10',
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="display text-lg tracking-wider2 text-bone">{tier.name}</span>
                  {tier.highlight && (
                    <TechnicalLabel className="rounded-full border border-ember/40 px-2.5 py-1 text-[0.5rem] text-ember-bright">
                      MOST POPULAR
                    </TechnicalLabel>
                  )}
                </div>

                <p className="mt-2 text-sm text-bone-soft">{tier.tagline}</p>

                <div className="mt-6 flex items-end gap-1.5">
                  <span className="display text-5xl text-bone">${tier.price}</span>
                  <span className="mb-1.5 text-sm text-bone-mute">/ mo</span>
                </div>

                <RevealGroup
                  as="ul"
                  variant="slide-right"
                  stagger={0.055}
                  start="top 80%"
                  className="mt-7 flex flex-1 flex-col gap-3"
                >
                  {tier.features.map((f) => (
                    <li
                      key={f}
                      data-reveal-child
                      className="flex items-start gap-3 text-sm text-bone-soft"
                    >
                      <Check size={15} className="mt-0.5 shrink-0 text-ember-bright" />
                      {f}
                    </li>
                  ))}
                </RevealGroup>

                <div className="mt-8">
                  <MagneticButton
                    onClick={() => startCheckout(tier.name)}
                    variant={tier.highlight ? 'solid' : 'ghost'}
                    strength={0.3}
                    className="w-full"
                  >
                    {pending === tier.name ? 'STARTING…' : tier.cta}
                  </MagneticButton>
                </div>
              </GlassPanel>
            </div>
          ))}
        </RevealGroup>

        <Reveal variant="fade" start="top 95%">
          <p className="mt-12 text-center text-sm text-bone-mute">
            All plans include a 14-day free trial. Cancel anytime. Prices in USD.
          </p>
        </Reveal>
      </section>
    </PageShell>
  );
}
