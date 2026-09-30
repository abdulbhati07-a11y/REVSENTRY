/**
 * Stripe Billing over the REST API (fetch + node:crypto) — no SDK, so it builds
 * with zero new dependencies. Handles Checkout, the billing portal, and webhook
 * signature verification + subscription lifecycle.
 */

import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from './env';
import { findUserById, findUserByStripeCustomer, updateUser } from './db';
import type { PlanId, SubscriptionStatus } from './types';

const API = 'https://api.stripe.com/v1';

function form(params: Record<string, string | undefined>): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined) p.append(k, v);
  return p.toString();
}

async function stripe<T>(path: string, body: string): Promise<T> {
  const res = await fetch(`${API}/${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.stripe.secretKey}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body,
  });
  if (!res.ok) throw new Error(`Stripe ${path} → ${res.status}: ${await res.text()}`);
  return (await res.json()) as T;
}

export function priceForPlan(plan: PlanId): string | undefined {
  return env.stripe.prices[plan];
}

export function planForPrice(priceId: string | undefined): PlanId | undefined {
  if (!priceId) return undefined;
  const entry = (Object.entries(env.stripe.prices) as [PlanId, string | undefined][]).find(
    ([, id]) => id === priceId,
  );
  return entry?.[0];
}

/** Create a subscription Checkout session and return its redirect URL. */
export async function createCheckoutSession(opts: {
  userId: string;
  email: string;
  plan: PlanId;
  customerId?: string;
}): Promise<string> {
  const price = priceForPlan(opts.plan);
  if (!price) throw new Error(`No Stripe price configured for plan ${opts.plan}`);

  const session = await stripe<{ url: string }>(
    'checkout/sessions',
    form({
      mode: 'subscription',
      'line_items[0][price]': price,
      'line_items[0][quantity]': '1',
      success_url: `${env.appUrl}/app?checkout=success`,
      cancel_url: `${env.appUrl}/pricing?checkout=cancelled`,
      client_reference_id: opts.userId,
      customer: opts.customerId,
      customer_email: opts.customerId ? undefined : opts.email,
      'subscription_data[trial_period_days]': '14',
      'metadata[userId]': opts.userId,
      'metadata[plan]': opts.plan,
      allow_promotion_codes: 'true',
    }),
  );
  return session.url;
}

/** Create a billing-portal session so a customer can manage their plan. */
export async function createPortalSession(customerId: string): Promise<string> {
  const session = await stripe<{ url: string }>(
    'billing_portal/sessions',
    form({ customer: customerId, return_url: `${env.appUrl}/app` }),
  );
  return session.url;
}

/**
 * How old a signed webhook may be before we refuse it. Stripe's own libraries
 * default to 300s; a wider window only widens the replay opportunity.
 */
const SIGNATURE_TOLERANCE_SECONDS = 300;

/**
 * Verify a Stripe webhook signature header against the raw request body.
 *
 * Includes replay protection. The HMAC alone only proves the body was signed
 * with our secret at *some* point — a captured delivery could be re-sent
 * indefinitely to re-apply a `customer.subscription.updated` and flip a user's
 * plan or subscription status. Stripe signs a timestamp into `t` (and covers it
 * with the HMAC), so we additionally require it to be recent.
 */
export function verifyStripeSignature(rawBody: string, sigHeader: string | null): boolean {
  if (!sigHeader || !env.stripe.webhookSecret) return false;
  const parts = Object.fromEntries(
    sigHeader.split(',').map((kv) => kv.split('=') as [string, string]),
  );
  const t = parts['t'];
  const v1 = parts['v1'];
  if (!t || !v1) return false;

  // Freshness check — rejects stale replays and far-future timestamps alike.
  const timestamp = Number(t);
  if (!Number.isFinite(timestamp)) return false;
  if (Math.abs(Date.now() / 1000 - timestamp) > SIGNATURE_TOLERANCE_SECONDS) return false;

  const expected = createHmac('sha256', env.stripe.webhookSecret)
    .update(`${t}.${rawBody}`, 'utf8')
    .digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(v1);
  return a.length === b.length && timingSafeEqual(a, b);
}

interface StripeEvent {
  type: string;
  data: { object: Record<string, unknown> };
}

/** Apply a verified webhook event to our user records. */
export async function handleStripeEvent(event: StripeEvent): Promise<void> {
  const obj = event.data.object;

  switch (event.type) {
    case 'checkout.session.completed': {
      const userId = (obj.client_reference_id ?? (obj.metadata as Record<string, string>)?.userId) as string | undefined;
      const customerId = obj.customer as string | undefined;
      const plan = (obj.metadata as Record<string, string>)?.plan as PlanId | undefined;
      if (userId && (await findUserById(userId))) {
        await updateUser(userId, {
          stripeCustomerId: customerId,
          plan,
          subscriptionStatus: 'trialing',
        });
      }
      break;
    }
    case 'customer.subscription.updated':
    case 'customer.subscription.created':
    case 'customer.subscription.deleted': {
      const customerId = obj.customer as string | undefined;
      if (!customerId) break;
      const user = await findUserByStripeCustomer(customerId);
      if (!user) break;
      const status = mapStatus(event.type === 'customer.subscription.deleted' ? 'canceled' : (obj.status as string));
      const priceId = (obj.items as { data?: { price?: { id?: string } }[] })?.data?.[0]?.price?.id;
      await updateUser(user.id, {
        subscriptionStatus: status,
        plan: planForPrice(priceId) ?? user.plan,
      });
      break;
    }
    default:
      break;
  }
}

function mapStatus(s: string): SubscriptionStatus {
  switch (s) {
    case 'trialing':
      return 'trialing';
    case 'active':
      return 'active';
    case 'past_due':
    case 'unpaid':
      return 'past_due';
    case 'canceled':
    case 'incomplete_expired':
      return 'canceled';
    default:
      return 'none';
  }
}
