#!/usr/bin/env node
/**
 * Stripe price bootstrap for REVSENTRY.
 *
 * Creates a Product + three recurring monthly Prices (Starter/Growth/Scale) in
 * your Stripe account and prints the price IDs to paste into `.env.local`.
 * Uses the Stripe REST API over fetch — no SDK, no install.
 *
 * Usage:
 *   STRIPE_SECRET_KEY=sk_test_xxx node scripts/stripe-setup.mjs
 *
 * Idempotency: this creates NEW prices each run. Run it once, then copy the IDs
 * into your env. Amounts mirror lib/constants PRICING (USD/month).
 */

const KEY = process.env.STRIPE_SECRET_KEY;
if (!KEY) {
  console.error('Set STRIPE_SECRET_KEY in the environment first.');
  process.exit(1);
}

const PLANS = [
  { id: 'STARTER', name: 'REVSENTRY Starter', amount: 2900 },
  { id: 'GROWTH', name: 'REVSENTRY Growth', amount: 5900 },
  { id: 'SCALE', name: 'REVSENTRY Scale', amount: 9900 },
];

async function stripe(path, params) {
  const body = new URLSearchParams(params).toString();
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${KEY}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body,
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(`Stripe ${path} → ${res.status}: ${json.error?.message ?? 'unknown error'}`);
  }
  return json;
}

async function main() {
  console.log('Creating Stripe product + prices…\n');
  const out = {};

  for (const plan of PLANS) {
    const product = await stripe('products', {
      name: plan.name,
      description: `${plan.id} plan — REVSENTRY revenue watchdog`,
    });
    const price = await stripe('prices', {
      product: product.id,
      unit_amount: String(plan.amount),
      currency: 'usd',
      'recurring[interval]': 'month',
      nickname: plan.id,
    });
    out[plan.id] = price.id;
    console.log(`  ${plan.id.padEnd(8)} $${(plan.amount / 100).toFixed(0)}/mo  →  ${price.id}`);
  }

  console.log('\nPaste these into .env.local:\n');
  console.log(`STRIPE_PRICE_STARTER=${out.STARTER}`);
  console.log(`STRIPE_PRICE_GROWTH=${out.GROWTH}`);
  console.log(`STRIPE_PRICE_SCALE=${out.SCALE}`);
  console.log(
    '\nNext: add a webhook endpoint at {APP_URL}/api/stripe/webhook in the Stripe\n' +
      'dashboard (events: checkout.session.completed, customer.subscription.*) and\n' +
      'copy its signing secret into STRIPE_WEBHOOK_SECRET.',
  );
}

main().catch((err) => {
  console.error('\n' + err.message);
  process.exit(1);
});
