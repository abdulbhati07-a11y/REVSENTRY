/**
 * Paddle Billing webhooks over `fetch` + `node:crypto` — no SDK, matching the
 * rest of the server layer (see lib/server/stripe.ts, lib/server/shopify.ts).
 * Handles signature verification and the subscription lifecycle that drives
 * entitlements.
 *
 * Everything here is deliberately idempotent. Paddle delivers at-least-once and
 * re-sends the identical payload on every retry, so a handler that "applies" an
 * event by appending or incrementing would corrupt state on the second delivery.
 * Each handler below is a last-write-wins update of the *current* Paddle state
 * keyed on the user, which means a duplicate delivery converges on the same
 * answer — no event log or dedup table is needed for correctness.
 */

import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from './env';
import { findUserById, findUserByPaddleCustomer, updateUser } from './db';
import type { PlanId, SubscriptionStatus, User } from './types';

/* ============================ plan ↔ price ============================ */

/**
 * The plan a price ID belongs to. Both cycles are searched, because annual and
 * monthly prices are separate Paddle price objects and a customer on either one
 * must resolve to the same plan.
 */
export function planForPriceId(priceId: string | undefined): PlanId | undefined {
  if (!priceId) return undefined;
  for (const [plan, ids] of Object.entries(env.paddle.prices)) {
    if (ids.month === priceId || ids.year === priceId) return plan as PlanId;
  }
  return undefined;
}

/* ============================== signature ============================= */

/**
 * How old a signed delivery may be. Paddle's own libraries use 5 seconds — much
 * tighter than Stripe's 300s. The window only bounds the replay opportunity; a
 * delivery in flight over a slow link is not at risk, because the timestamp is
 * when Paddle *signed* it, not when we received it. Keeping Paddle's value means
 * a captured delivery is useless almost immediately.
 */
const SIGNATURE_TOLERANCE_SECONDS = 5;

/**
 * Verify the `Paddle-Signature` header against the raw request body.
 *
 * Header shape is `ts=<unix>;h1=<hex>`. The signed string is `ts:rawBody` —
 * note the colon, where Stripe uses a dot — and `h1` is the HMAC-SHA256 of that
 * string under this notification destination's secret (`pdl_ntfset_…`), which
 * is per-destination and NOT the API key.
 *
 * `rawBody` must be the exact bytes received. Re-serializing parsed JSON changes
 * key order and whitespace and will never match the signature.
 */
export function verifyPaddleSignature(rawBody: string, sigHeader: string | null): boolean {
  if (!sigHeader || !env.paddle.webhookSecret) return false;

  // Parsed by hand rather than with Object.fromEntries(split(',')): the
  // separator is `;` here, and a value containing `=` must not be truncated.
  const parts: Record<string, string> = {};
  for (const kv of sigHeader.split(';')) {
    const eq = kv.indexOf('=');
    if (eq > 0) parts[kv.slice(0, eq).trim()] = kv.slice(eq + 1).trim();
  }

  const ts = parts.ts;
  const h1 = parts.h1;
  if (!ts || !h1) return false;

  // Freshness. Rejects stale replays and far-future timestamps alike.
  const timestamp = Number(ts);
  if (!Number.isFinite(timestamp)) return false;
  if (Math.abs(Date.now() / 1000 - timestamp) > SIGNATURE_TOLERANCE_SECONDS) return false;

  const expected = createHmac('sha256', env.paddle.webhookSecret)
    .update(`${ts}:${rawBody}`, 'utf8')
    .digest('hex');

  const a = Buffer.from(expected);
  const b = Buffer.from(h1);
  return a.length === b.length && timingSafeEqual(a, b);
}

/* ============================ event handling ========================== */

export interface PaddleEvent {
  event_id?: string;
  event_type?: string;
  notification_id?: string;
  data?: Record<string, unknown>;
}

const str = (v: unknown): string | undefined =>
  typeof v === 'string' && v.length > 0 ? v : undefined;

/** The price ID of a transaction or subscription's first line item. */
function firstPriceId(obj: Record<string, unknown>): string | undefined {
  const items = obj.items;
  if (!Array.isArray(items) || items.length === 0) return undefined;
  const price = (items[0] as { price?: { id?: unknown } })?.price;
  return str(price?.id);
}

/**
 * The user id we attached at checkout via `customData`. Paddle copies a
 * transaction's custom data onto the subscription it creates and echoes it on
 * every subsequent event, so this survives the whole lifecycle.
 */
function customUserId(obj: Record<string, unknown>): string | undefined {
  const custom = obj.custom_data;
  if (!custom || typeof custom !== 'object') return undefined;
  return str((custom as Record<string, unknown>).userId);
}

/**
 * Resolve the account an event belongs to.
 *
 * Custom data is preferred because it is exact: it names the user who checked
 * out, even if they are one of several people on the same Paddle customer. The
 * customer id is the fallback for subscriptions created outside our checkout
 * (a dashboard or API-created subscription, which carries no custom data).
 */
async function resolveUser(obj: Record<string, unknown>): Promise<User | undefined> {
  const userId = customUserId(obj);
  if (userId) {
    const user = await findUserById(userId);
    if (user) return user;
  }
  const customerId = str(obj.customer_id);
  return customerId ? findUserByPaddleCustomer(customerId) : undefined;
}

function mapStatus(status: string | undefined): SubscriptionStatus {
  switch (status) {
    case 'trialing':
      return 'trialing';
    case 'active':
      return 'active';
    case 'past_due':
      return 'past_due';
    case 'canceled':
      return 'canceled';
    // Paused means no billing and no service. Mapped to `past_due` rather than
    // `canceled` because the subscription still exists and can resume; both are
    // non-entitling, so the distinction only affects display.
    case 'paused':
      return 'past_due';
    default:
      return 'none';
  }
}

/**
 * Apply a verified webhook event to our user records.
 *
 * Only the four events this product subscribes to are handled; anything else is
 * a deliberate no-op rather than a throw, so an event added to the destination
 * later cannot start failing deliveries.
 */
export async function handlePaddleEvent(event: PaddleEvent): Promise<void> {
  const obj = event.data;
  if (!event.event_type || !obj) return;

  switch (event.event_type) {
    /**
     * A payment succeeded. This is where the Paddle customer id is first
     * captured and the plan attached.
     *
     * `subscriptionStatus` is deliberately NOT set for subscription
     * transactions. Paddle sends `transaction.completed` and
     * `subscription.created` as separate deliveries with no ordering guarantee,
     * so writing `active` here would overwrite a `trialing` written moments
     * earlier and show a trial customer as a paying one. The subscription
     * events own the status; this event only owns the linkage.
     *
     * The one exception is a transaction with no subscription — a genuine
     * one-off purchase, which nothing else will ever report on.
     */
    case 'transaction.completed': {
      const user = await resolveUser(obj);
      if (!user) break;

      const patch: Partial<User> = {};
      const customerId = str(obj.customer_id);
      if (customerId) patch.paddleCustomerId = customerId;

      const plan = planForPriceId(firstPriceId(obj));
      if (plan) patch.plan = plan;

      if (!str(obj.subscription_id)) patch.subscriptionStatus = 'active';

      if (Object.keys(patch).length > 0) await updateUser(user.id, patch);
      break;
    }

    /**
     * Subscription lifecycle. `subscription.canceled` fires only once the
     * cancellation has actually taken effect — if a customer cancels but their
     * paid period is still running, Paddle keeps status `active` and sets
     * `scheduled_change` instead. That is why this handler reads `status` from
     * the payload rather than inferring access from the event type: a scheduled
     * cancellation must keep the customer entitled until the period ends.
     */
    case 'subscription.created':
    case 'subscription.updated':
    case 'subscription.canceled': {
      const user = await resolveUser(obj);
      if (!user) break;

      const patch: Partial<User> = {
        subscriptionStatus: mapStatus(
          event.event_type === 'subscription.canceled' ? 'canceled' : str(obj.status),
        ),
      };

      const customerId = str(obj.customer_id);
      if (customerId) patch.paddleCustomerId = customerId;

      // A price change (upgrade/downgrade) arrives as subscription.updated with
      // a new item price. Left alone when the price is unrecognized, so an
      // unrelated catalog change cannot silently downgrade a paying customer.
      const plan = planForPriceId(firstPriceId(obj));
      if (plan) patch.plan = plan;

      await updateUser(user.id, patch);
      break;
    }

    default:
      break;
  }
}

/* ============================== Paddle API ============================= */

/**
 * Paddle runs sandbox and live as two separate accounts behind two hostnames,
 * and a key issued by one is simply rejected by the other. The environment
 * variable decides which — never the key's own shape, because inferring the
 * account from the credential is exactly the guess this codebase refuses to
 * make elsewhere (see assertPaddleBilling in ./env).
 */
function apiBase(): string {
  return env.paddle.environment === 'sandbox'
    ? 'https://sandbox-api.paddle.com'
    : 'https://api.paddle.com';
}

async function paddleApi<T>(path: string, body: string): Promise<T> {
  const res = await fetch(`${apiBase()}/${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.paddle.apiKey}`,
      'Content-Type': 'application/json',
    },
    body,
  });
  if (!res.ok) throw new Error(`Paddle ${path} → ${res.status}: ${await res.text()}`);
  return (await res.json()) as T;
}

interface PortalSession {
  data?: { urls?: { general?: { overview?: string } } };
}

/**
 * An authenticated link into Paddle's hosted customer portal.
 *
 * Paddle has no billing portal *session* in Stripe's sense. The portal itself is
 * a standing Paddle app at customer-portal.paddle.com, always on; what this
 * creates is a short-lived token that signs one customer into it. So the URL is
 * generated per click and returns with the customer attached — it must never be
 * cached, stored, or embedded in an iframe, because it is a credential rather
 * than a link.
 *
 * No `subscription_ids` are sent, which returns the overview page. That is
 * deliberate: the overview lists every subscription the account holds and lets
 * the customer choose, whereas a deep link would have to guess which one they
 * meant.
 */
export async function createCustomerPortalSession(customerId: string): Promise<string> {
  const session = await paddleApi<PortalSession>(
    `customers/${encodeURIComponent(customerId)}/portal-sessions`,
    // The endpoint takes no required fields, but Paddle's schema marks the body
    // itself as required, so an empty object is sent rather than nothing.
    '{}',
  );

  const url = session.data?.urls?.general?.overview;
  if (!url) throw new Error('Paddle returned no customer portal URL.');
  return url;
}
