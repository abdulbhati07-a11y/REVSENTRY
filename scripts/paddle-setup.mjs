#!/usr/bin/env node
/**
 * Paddle catalog bootstrap for REVSENTRY.
 *
 * Creates one product per plan (Starter/Growth/Scale) with a monthly and an
 * annual price, a 7-day trial on each, and country price overrides for the UK,
 * Ireland and Australia. Prints every product and price ID so the catalog can be
 * mapped into the app. Uses the Paddle REST API over fetch — no SDK, no install.
 *
 * Usage:
 *   PADDLE_API_KEY=pdl_sdbx_xxx node scripts/paddle-setup.mjs
 *
 * The environment comes from the key prefix alone — `pdl_sdbx_` targets
 * sandbox-api.paddle.com and `pdl_live_` targets api.paddle.com — so a live key
 * cannot be run against sandbox by accident, or the reverse. Nothing here reads
 * the app's runtime environment.
 *
 * Idempotent: products are matched by name and prices by billing interval, so a
 * second run reuses what already exists instead of duplicating the catalog.
 * Existing prices are left untouched — this script never edits a price, because
 * a PATCH replaces the whole override list and a careless one would silently drop
 * overrides. Adjust those in the dashboard.
 *
 * Amounts are strings in the currency's lowest denomination: USD 29.00 is "2900".
 * Base amounts mirror lib/constants PRICING. Annual is 10x monthly, roughly 17%
 * off twelve monthly payments.
 */

const KEY = process.env.PADDLE_API_KEY;
if (!KEY) {
  console.error('Set PADDLE_API_KEY in the environment first (pdl_sdbx_… for sandbox).');
  process.exit(1);
}

const BASE = KEY.startsWith('pdl_sdbx_')
  ? 'https://sandbox-api.paddle.com'
  : KEY.startsWith('pdl_live_')
    ? 'https://api.paddle.com'
    : null;

if (!BASE) {
  console.error(
    'Unrecognized Paddle API key prefix. Expected pdl_sdbx_ (sandbox) or pdl_live_ (live).',
  );
  process.exit(1);
}

const LIVE = BASE === 'https://api.paddle.com';

/**
 * Country → [monthly, annual] override amounts, in that country's own currency.
 *
 * These three markets all have purchasing power close to parity with the US, so
 * unlike a genuine PPP market (India, Brazil) this is localisation rather than
 * discounting: the point is a round local number in the local currency instead
 * of a converted one. They are a starting point — change the numbers here and
 * re-run, or edit the prices in the dashboard.
 *
 * Whether these read as a discount or a premium depends on your tax_mode: UK,
 * Irish and Australian list prices are normally quoted tax-inclusive, while a US
 * price is normally tax-exclusive. Check that before treating them as final.
 */
const CURRENCY = { GB: 'GBP', IE: 'EUR', AU: 'AUD' };

const PLANS = [
  {
    id: 'STARTER',
    name: 'REVSENTRY Starter',
    monthly: '2900', // $29.00
    annual: '29000', // $290.00
    local: { GB: ['2500', '25000'], IE: ['2700', '27000'], AU: ['4500', '45000'] },
  },
  {
    id: 'GROWTH',
    name: 'REVSENTRY Growth',
    monthly: '5900', // $59.00
    annual: '59000', // $590.00
    local: { GB: ['4900', '49000'], IE: ['5500', '55000'], AU: ['8900', '89000'] },
  },
  {
    id: 'SCALE',
    name: 'REVSENTRY Scale',
    monthly: '9900', // $99.00
    annual: '99000', // $990.00
    local: { GB: ['8500', '85000'], IE: ['9500', '95000'], AU: ['14900', '149000'] },
  },
];

/** Trial length. `requires_payment_method: true` matches Stripe's trial behaviour. */
const TRIAL = { interval: 'day', frequency: 7, requires_payment_method: true };

/** Build the override array for one plan at one cadence (index 0 monthly, 1 annual). */
function overridesFor(plan, interval) {
  const i = interval === 'month' ? 0 : 1;
  return Object.entries(plan.local).map(([country, amounts]) => ({
    country_codes: [country],
    unit_price: { amount: amounts[i], currency_code: CURRENCY[country] },
  }));
}

async function paddle(path, init = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${KEY}`,
      'Content-Type': 'application/json',
      ...init.headers,
    },
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = json?.error ?? {};
    throw new Error(
      `Paddle ${init.method ?? 'GET'} ${path} → ${res.status}: ${e.detail ?? e.code ?? 'unknown error'}`,
    );
  }
  return json;
}

/** One page is enough for a catalog this size; per_page 200 is Paddle's maximum. */
async function list(path) {
  const json = await paddle(path);
  return json.data ?? [];
}

async function main() {
  console.log(
    `Paddle environment: ${LIVE ? 'LIVE — api.paddle.com' : 'SANDBOX — sandbox-api.paddle.com'}\n`,
  );
  if (LIVE) console.log('  !! Writing to your LIVE catalog.\n');

  const products = await list('/products?per_page=200');
  const rows = [];

  for (const plan of PLANS) {
    let product = products.find((p) => p.name === plan.name);
    if (!product) {
      product = (
        await paddle('/products', {
          method: 'POST',
          body: JSON.stringify({
            name: plan.name,
            description: `${plan.id} plan — REVSENTRY revenue watchdog`,
            tax_category: 'saas',
          }),
        })
      ).data;
    }

    const prices = await list(`/prices?product_id=${product.id}&per_page=200`);
    const ids = {};

    for (const [interval, amount] of [
      ['month', plan.monthly],
      ['year', plan.annual],
    ]) {
      let price = prices.find((p) => p.billing_cycle?.interval === interval);
      if (!price) {
        price = (
          await paddle('/prices', {
            method: 'POST',
            body: JSON.stringify({
              product_id: product.id,
              description: `${plan.name} — ${interval === 'month' ? 'monthly' : 'annual'}`,
              unit_price: { amount, currency_code: 'USD' },
              billing_cycle: { interval, frequency: 1 },
              trial_period: TRIAL,
              unit_price_overrides: overridesFor(plan, interval),
            }),
          })
        ).data;
      }
      ids[interval] = price.id;
    }

    rows.push({ plan, product, ids });
  }

  console.log('Product and price IDs\n');
  for (const { plan, product, ids } of rows) {
    console.log(`  ${plan.id}`);
    console.log(`    product          ${product.id}`);
    console.log(`    monthly          ${ids.month}   $${Number(plan.monthly) / 100}`);
    console.log(`    annual           ${ids.year}   $${Number(plan.annual) / 100}`);
  }

  console.log('\nLocal price overrides (adjust in the dashboard or re-run after editing)\n');
  for (const { plan } of rows) {
    for (const [cadence, i] of [['monthly', 0], ['annual', 1]]) {
      const parts = Object.entries(plan.local).map(
        ([country, amounts]) => `${country} ${CURRENCY[country]} ${Number(amounts[i]) / 100}`,
      );
      console.log(`  ${plan.id.padEnd(8)} ${cadence.padEnd(8)} ${parts.join('   ')}`);
    }
  }

  console.log('\nPaste these into .env.local and your host:\n');
  for (const { plan, ids } of rows) {
    console.log(`PADDLE_PRICE_${plan.id}=${ids.month}`);
    console.log(`PADDLE_PRICE_${plan.id}_ANNUAL=${ids.year}`);
  }

  console.log(
    '\nNext: create a notification destination in Paddle for\n' +
      '  transaction.completed, subscription.created, subscription.updated, subscription.canceled\n' +
      'pointing at {APP_URL}/api/paddle/webhook, and copy its pdl_ntfset_… secret into\n' +
      'PADDLE_WEBHOOK_SECRET. Sandbox and live destinations have separate secrets.',
  );
}

main().catch((err) => {
  console.error('\n' + err.message);
  process.exit(1);
});
