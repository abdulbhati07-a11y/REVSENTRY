import { headers } from 'next/headers';
import { env } from '@/lib/server/env';
import { PRICING } from '@/lib/constants';
import { SELF_SERVE_PLANS, normalizeCountry, type PlanKey, type Tier } from '@/lib/paddle';
import PricingTiers from '@/components/pricing/PricingTiers';

/**
 * Server wrapper for the pricing page.
 *
 * It exists for exactly two jobs, both of which have to happen off the client:
 * read the visitor's country from the request, and read the Paddle client token
 * and price IDs from the environment. Everything else — the copy, the tiers, the
 * motion — lives in components/pricing/PricingTiers.tsx unchanged.
 *
 * The country never reaches Paddle from here. It is a hint passed down as a
 * prop; the client component decides whether to forward it, and passes nothing
 * at all when the header is missing so Paddle geolocates from the visitor's IP.
 *
 * Reading a request header makes this page dynamic — it is server-rendered per
 * request rather than served as a static shell. That is the cost of localized
 * pricing, and it is worth knowing before it shows up in a caching surprise.
 */
export const dynamic = 'force-dynamic';

export default function PricingPage() {
  const country = normalizeCountry(headers().get('x-vercel-ip-country'));

  const tiers: Tier[] = PRICING.map((tier) => {
    const plan = tier.name as PlanKey;
    const ids = env.paddle.prices[plan];
    const selfServe = SELF_SERVE_PLANS.includes(plan);

    return {
      name: tier.name,
      description: tier.tagline,
      features: [...tier.features],
      cta: tier.cta,
      highlight: tier.highlight,
      // SCALE is sold by demo, so it stays unpriced and its button never opens a
      // checkout. A half-configured plan (one ID but not the other) is treated
      // the same way rather than shipping a button that fails on one cycle.
      priceId:
        selfServe && ids?.month && ids?.year ? { month: ids.month, year: ids.year } : null,
    };
  });

  return (
    <PricingTiers
      tiers={tiers}
      // Empty in development means the page degrades to its pre-billing
      // behaviour: buttons route to /signup instead of opening a checkout that
      // cannot work. A missing token can never reach production — env.ts refuses
      // to build without it.
      clientToken={env.paddle.clientToken ?? ''}
      // Production can only ever be exactly 'sandbox' or 'live' (assertPaddleBilling
      // in lib/server/env.ts rejects anything else at build time), so this
      // fallback is reachable in development only, where it is the safe choice.
      environment={env.paddle.environment === 'live' ? 'live' : 'sandbox'}
      country={country}
    />
  );
}
