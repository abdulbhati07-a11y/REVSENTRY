/**
 * Entitlements — the gate between "what was bought" and "what may be used".
 *
 * `plan` and `subscriptionStatus` are separate facts, and the whole reason this
 * module exists is that a cancelled account keeps `plan: 'GROWTH'` forever.
 * Gating on the plan alone therefore serves the paid product to someone who
 * stopped paying, so these tests pin the status half of the decision as well.
 *
 * The module is pure — no environment, no I/O — so it is imported directly.
 */

import { describe, expect, it } from 'vitest';
import { entitledPlan, hasPaidAccess } from '@/lib/server/entitlements';
import type { User } from '@/lib/server/types';

const user = (plan: User['plan'], subscriptionStatus: User['subscriptionStatus']) =>
  ({ plan, subscriptionStatus }) as Pick<User, 'plan' | 'subscriptionStatus'>;

describe('entitlements — hasPaidAccess', () => {
  it('grants access on the two in-good-standing statuses', () => {
    expect(hasPaidAccess(user('GROWTH', 'active'))).toBe(true);
    expect(hasPaidAccess(user('STARTER', 'trialing'))).toBe(true);
  });

  it('denies access to a cancelled account that still carries its plan', () => {
    // The case this module exists for: the plan is a record of what was bought.
    expect(hasPaidAccess(user('GROWTH', 'canceled'))).toBe(false);
  });

  it('denies access while a payment is past due', () => {
    // Deliberate, and the one arguable choice here: Paddle suggests a grace
    // period during dunning. Granting it is a pricing decision, so it is off
    // until someone decides otherwise.
    expect(hasPaidAccess(user('GROWTH', 'past_due'))).toBe(false);
  });

  it('denies access to an account that never subscribed', () => {
    expect(hasPaidAccess(user(undefined, 'none'))).toBe(false);
    expect(hasPaidAccess(undefined)).toBe(false);
    expect(hasPaidAccess(null)).toBe(false);
  });

  it('denies access when a status is unaccountably paired with no plan', () => {
    // Belt and braces: a status alone grants nothing, so a row that somehow
    // reached 'active' without a plan cannot unlock the paid product.
    expect(hasPaidAccess(user(undefined, 'active'))).toBe(false);
  });
});

describe('entitlements — entitledPlan', () => {
  it('returns the plan only while it is in good standing', () => {
    expect(entitledPlan(user('GROWTH', 'active'))).toBe('GROWTH');
    expect(entitledPlan(user('GROWTH', 'canceled'))).toBeUndefined();
    expect(entitledPlan(user('GROWTH', 'past_due'))).toBeUndefined();
  });

  it('returns undefined for an anonymous or unknown account', () => {
    expect(entitledPlan(undefined)).toBeUndefined();
    expect(entitledPlan(null)).toBeUndefined();
    expect(entitledPlan(user(undefined, 'none'))).toBeUndefined();
  });
});
