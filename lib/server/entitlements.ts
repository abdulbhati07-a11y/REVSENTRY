/**
 * Entitlements — one place that answers "what is this account actually allowed
 * to use right now?", derived from the subscription state Paddle maintains.
 *
 * `plan` and `subscriptionStatus` are two different facts, and only one of them
 * is about money. `plan` records what the account *bought*; the status records
 * whether that purchase is currently in good standing. A cancelled customer
 * keeps `plan: 'GROWTH'` forever — it is the record of what they bought — so
 * gating a feature on `plan` alone hands the paid product to someone who
 * stopped paying. Everything that gates a feature goes through here instead.
 *
 * The gate below follows Paddle's own recommendation for Billing
 * (`subscription-sync`): active or trialing. Two deliberate consequences worth
 * knowing about:
 *
 *   • `past_due` is NOT entitled. Paddle recommends granting a grace period
 *     during dunning instead, since it is retrying the payment for you. That is
 *     a product decision rather than a technical one, so it is called out
 *     explicitly rather than assumed — see ENTITLED_STATUSES.
 *   • A cancellation scheduled for the end of the paid period keeps status
 *     `active` (Paddle only flips to `canceled` when the date arrives), so the
 *     customer keeps access for exactly the time they paid for. Nothing here
 *     needs to special-case that.
 */

import type { PlanId, SubscriptionStatus, User } from './types';

/**
 * The statuses that grant paid features.
 *
 * `past_due` is excluded on purpose: Paddle's guidance is that it is *usually*
 * fine to keep serving during dunning, but "usually" is a pricing decision and
 * getting it wrong either gives the product away or cuts off a customer whose
 * card merely expired. Adding it here is the one-line change if a grace period
 * is wanted.
 */
const ENTITLED_STATUSES: readonly SubscriptionStatus[] = ['trialing', 'active'];

/** The subset of User this module needs, so callers can pass a partial record. */
type SubscriptionState = Pick<User, 'plan' | 'subscriptionStatus'>;

/** True when the account is paid-up and should be served the paid product. */
export function hasPaidAccess(user: SubscriptionState | undefined | null): boolean {
  if (!user?.plan) return false;
  return ENTITLED_STATUSES.includes(user.subscriptionStatus);
}

/**
 * The plan to gate features on — `undefined` when the account is not entitled.
 *
 * Returning undefined rather than the raw plan is the whole point: it makes the
 * distinction impossible to forget at the call site, because every existing
 * consumer of a plan already has a defined fallback for "no plan".
 */
export function entitledPlan(user: SubscriptionState | undefined | null): PlanId | undefined {
  return hasPaidAccess(user) ? user!.plan : undefined;
}
