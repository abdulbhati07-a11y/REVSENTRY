'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check } from 'lucide-react';
import { PageShell, PageHeading } from '@/components/ui/PageShell';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { MagneticButton } from '@/components/ui/MagneticButton';
import { TechnicalLabel } from '@/components/ui/TechnicalLabel';
import { PRICING } from '@/lib/constants';
import { cn } from '@/lib/utils';

/**
 * PRICING — three sellable tiers in the REVSENTRY vibe. Each CTA starts Stripe
 * Checkout via /api/stripe/checkout: signed-in users go straight to a hosted
 * checkout with a 14-day trial; anyone else (or a server without billing keys)
 * is routed to signup to create an account first.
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
      <section className="mx-auto w-full max-w-[1600px] px-5 py-24 sm:px-8 md:py-32">
        <PageHeading
          eyebrow="PRICING · SIMPLE & HONEST"
          title="PRICED TO PAY FOR ITSELF."
          subtitle="One caught revenue drop covers the plan. Start free — connect your store in a click, no card required."
        />

        <div className="mt-16 grid grid-cols-1 gap-5 lg:grid-cols-3">
          {PRICING.map((tier) => (
            <GlassPanel
              key={tier.name}
              accent
              glow={tier.highlight}
              className={cn(
                'flex flex-col p-7',
                tier.highlight && 'ring-1 ring-ember/40',
              )}
            >
              <div className="flex items-center justify-between">
                <span className="display text-lg tracking-wider2 text-bone">
                  {tier.name}
                </span>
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

              <ul className="mt-7 flex flex-1 flex-col gap-3">
                {tier.features.map((f) => (
                  <li key={f} className="flex items-start gap-3 text-sm text-bone-soft">
                    <Check size={15} className="mt-0.5 shrink-0 text-ember-bright" />
                    {f}
                  </li>
                ))}
              </ul>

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
          ))}
        </div>

        <p className="mt-12 text-center text-sm text-bone-mute">
          All plans include a 14-day free trial. Cancel anytime. Prices in USD.
        </p>
      </section>
    </PageShell>
  );
}
