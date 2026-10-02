/**
 * Paddle billing — shared, environment-free definitions.
 *
 * Deliberately imports nothing from lib/server/env. The pricing page is a client
 * component tree, and pulling the server env module into it would drag
 * process.env reads — and the production guardrails that fire on them — into the
 * browser bundle. The server resolves values and passes them down as props.
 */

export type PlanKey = 'STARTER' | 'GROWTH' | 'SCALE';

export type BillingCycle = 'month' | 'year';

/**
 * One sellable tier, as the pricing UI renders it.
 *
 * `priceId` is null for tiers that are not self-serve: SCALE is sold by demo, so
 * there is no price to hand checkout and its button must not open one. Putting
 * that in the type rather than leaving it to a lookup means a missing ID is a
 * compile-time fact instead of a runtime surprise in a customer's browser.
 */
export interface Tier {
  name: string;
  description: string;
  features: string[];
  cta: string;
  highlight: boolean;
  priceId: { month: string; year: string } | null;
}

/** Plans a visitor can buy without talking to us. SCALE is excluded on purpose. */
export const SELF_SERVE_PLANS: readonly PlanKey[] = ['STARTER', 'GROWTH'];

/** Paddle.js v2 from Paddle's CDN — no bundler dependency, matching the repo's zero-SDK rule. */
export const PADDLE_JS_SRC = 'https://cdn.paddle.com/paddle/v2/paddle.js';

/**
 * Vercel sets x-vercel-ip-country to an ISO 3166-1 alpha-2 code. Anything that is
 * not two letters — or the 'XX' placeholder it uses for an unresolvable IP — is
 * treated as "no country", which is passed to Paddle as an absent address so it
 * geolocates from the visitor's IP instead. Our own uncertainty is never
 * forwarded as if it were a country.
 */
export function normalizeCountry(header: string | null): string | null {
  if (!header) return null;
  const code = header.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(code) || code === 'XX') return null;
  return code;
}
