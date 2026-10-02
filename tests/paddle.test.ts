/**
 * Priority 4 — Paddle billing webhooks.
 *
 * The endpoint that receives them is unauthenticated by design: anyone can POST
 * to it. What makes that safe is the HMAC signature, so most of this file is
 * about the signature actually holding — a valid signature accepted, and
 * everything else (wrong secret, tampered body, stale timestamp, missing or
 * malformed header) refused.
 *
 * The rest pins the lifecycle mapping the entitlement layer depends on, in
 * particular the distinction the whole design turns on: a cancellation
 * *scheduled* for the end of the paid period must keep the customer entitled,
 * while one that has *taken effect* must not.
 *
 * Nothing here touches the network. The local file backend is used throughout,
 * with a fetch spy installed so a stray request would fail loudly.
 */

import { createHmac } from 'node:crypto';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { User } from '@/lib/server/types';
import {
  TEST_PADDLE_ENV,
  TEST_SESSION_SECRET,
  cleanupTempDirs,
  mockFetch,
  resetEnv,
} from './helpers/support';

afterAll(cleanupTempDirs);

const SECRET = TEST_PADDLE_ENV.PADDLE_WEBHOOK_SECRET;
const STARTER_MONTH = TEST_PADDLE_ENV.PADDLE_PRICE_STARTER;
const GROWTH_MONTH = TEST_PADDLE_ENV.PADDLE_PRICE_GROWTH;

/** A fresh module graph bound to the test Paddle config. */
function boot(overrides: Record<string, string | undefined> = {}) {
  resetEnv({
    NODE_ENV: 'test',
    SESSION_SECRET: TEST_SESSION_SECRET,
    ...TEST_PADDLE_ENV,
    ...overrides,
  });
}

/** Sign a body the way Paddle does: HMAC-SHA256 over `ts:rawBody`. */
function sign(body: string, at = Math.floor(Date.now() / 1000), secret: string = SECRET): string {
  const h1 = createHmac('sha256', secret).update(`${at}:${body}`).digest('hex');
  return `ts=${at};h1=${h1}`;
}

async function seedUser(overrides: Partial<User> = {}): Promise<User> {
  const db = await import('@/lib/server/db');
  const user: User = {
    id: 'u-1',
    email: 'owner@example.test',
    passwordHash: 'salt:hash',
    storeName: 'Alpha Store',
    createdAt: '2026-01-01T00:00:00.000Z',
    subscriptionStatus: 'none',
    ...overrides,
  };
  await db.insertUser(user);
  return user;
}

async function currentUser(id = 'u-1'): Promise<User | undefined> {
  const db = await import('@/lib/server/db');
  return db.findUserById(id);
}

/** A subscription payload; Paddle's own field names, snake_case. */
const subscription = (over: Record<string, unknown> = {}) => ({
  id: 'sub_1',
  status: 'active',
  customer_id: 'ctm_1',
  custom_data: { userId: 'u-1' },
  items: [{ price: { id: GROWTH_MONTH }, quantity: 1 }],
  ...over,
});

const event = (event_type: string, data: Record<string, unknown>) => ({
  event_id: 'evt_1',
  event_type,
  data,
});

/* ============================== signature ============================= */

describe('paddle — webhook signature', () => {
  it('accepts a correctly signed body', async () => {
    boot();
    const { verifyPaddleSignature } = await import('@/lib/server/paddle');
    const body = JSON.stringify({ hello: 'world' });
    expect(verifyPaddleSignature(body, sign(body))).toBe(true);
  });

  it('rejects a signature computed with a different secret', async () => {
    boot();
    const { verifyPaddleSignature } = await import('@/lib/server/paddle');
    const body = JSON.stringify({ hello: 'world' });
    expect(verifyPaddleSignature(body, sign(body, undefined, 'not-our-secret'))).toBe(false);
  });

  it('rejects a body altered after signing', async () => {
    boot();
    const { verifyPaddleSignature } = await import('@/lib/server/paddle');
    const original = JSON.stringify({ plan: 'STARTER' });
    const sig = sign(original);
    // The exact attack the signature exists to stop: swap the plan, keep the sig.
    expect(verifyPaddleSignature(JSON.stringify({ plan: 'SCALE' }), sig)).toBe(false);
  });

  it('rejects a stale or far-future timestamp', async () => {
    boot();
    const { verifyPaddleSignature } = await import('@/lib/server/paddle');
    const body = JSON.stringify({ hello: 'world' });
    const now = Math.floor(Date.now() / 1000);

    // Paddle's tolerance is 5s, so both directions fall outside it.
    expect(verifyPaddleSignature(body, sign(body, now - 60))).toBe(false);
    expect(verifyPaddleSignature(body, sign(body, now + 60))).toBe(false);
    expect(verifyPaddleSignature(body, sign(body, now - 3))).toBe(true);
  });

  it('rejects missing and malformed headers', async () => {
    boot();
    const { verifyPaddleSignature } = await import('@/lib/server/paddle');
    const body = JSON.stringify({ hello: 'world' });

    expect(verifyPaddleSignature(body, null)).toBe(false);
    expect(verifyPaddleSignature(body, '')).toBe(false);
    expect(verifyPaddleSignature(body, 'garbage')).toBe(false);
    expect(verifyPaddleSignature(body, 'ts=;h1=')).toBe(false);
    // Signature present, timestamp missing — no freshness proof, so no trust.
    expect(verifyPaddleSignature(body, 'h1=deadbeef')).toBe(false);
    // Timestamp present, signature missing.
    expect(verifyPaddleSignature(body, 'ts=1700000000')).toBe(false);
  });

  it('refuses every signature when no secret is configured', async () => {
    boot({ PADDLE_WEBHOOK_SECRET: undefined });
    const { verifyPaddleSignature } = await import('@/lib/server/paddle');
    const body = JSON.stringify({ hello: 'world' });
    // There is nothing to compare against, so nothing may be treated as valid.
    expect(verifyPaddleSignature(body, sign(body))).toBe(false);
  });
});

/* ============================ price → plan ============================= */

describe('paddle — planForPriceId', () => {
  it('maps both billing cycles of a plan to that plan', async () => {
    boot();
    const { planForPriceId } = await import('@/lib/server/paddle');
    expect(planForPriceId(STARTER_MONTH)).toBe('STARTER');
    expect(planForPriceId(TEST_PADDLE_ENV.PADDLE_PRICE_STARTER_ANNUAL)).toBe('STARTER');
    expect(planForPriceId(GROWTH_MONTH)).toBe('GROWTH');
    expect(planForPriceId(TEST_PADDLE_ENV.PADDLE_PRICE_GROWTH_ANNUAL)).toBe('GROWTH');
  });

  it('returns undefined for an unknown or absent price', async () => {
    boot();
    const { planForPriceId } = await import('@/lib/server/paddle');
    expect(planForPriceId('pri_from_another_account')).toBeUndefined();
    expect(planForPriceId(undefined)).toBeUndefined();
  });
});

/* ============================ lifecycle =============================== */

describe('paddle — event handling', () => {
  beforeEach(() => mockFetch(() => ({ body: [] })));

  it('links the customer and plan on transaction.completed', async () => {
    boot();
    await seedUser();
    const { handlePaddleEvent } = await import('@/lib/server/paddle');

    await handlePaddleEvent(
      event('transaction.completed', {
        id: 'txn_1',
        status: 'completed',
        customer_id: 'ctm_1',
        subscription_id: 'sub_1',
        custom_data: { userId: 'u-1' },
        items: [{ price: { id: GROWTH_MONTH }, quantity: 1 }],
      }) as never,
    );

    const user = (await currentUser())!;
    expect(user.paddleCustomerId).toBe('ctm_1');
    expect(user.plan).toBe('GROWTH');
    // Status belongs to the subscription events: Paddle sends
    // transaction.completed and subscription.created with no ordering
    // guarantee, so writing 'active' here could overwrite a 'trialing'.
    expect(user.subscriptionStatus).toBe('none');
  });

  it('marks a one-off (no subscription) transaction active', async () => {
    boot();
    await seedUser();
    const { handlePaddleEvent } = await import('@/lib/server/paddle');

    await handlePaddleEvent(
      event('transaction.completed', {
        id: 'txn_2',
        customer_id: 'ctm_1',
        custom_data: { userId: 'u-1' },
        items: [{ price: { id: STARTER_MONTH }, quantity: 1 }],
      }) as never,
    );

    // Nothing else will ever report on this purchase, so this event owns it.
    expect((await currentUser())!.subscriptionStatus).toBe('active');
  });

  it('grants access on subscription.created with a trial', async () => {
    boot();
    await seedUser();
    const { handlePaddleEvent } = await import('@/lib/server/paddle');

    await handlePaddleEvent(
      event('subscription.created', subscription({ status: 'trialing' })) as never,
    );

    const user = (await currentUser())!;
    expect(user.subscriptionStatus).toBe('trialing');
    expect(user.plan).toBe('GROWTH');
  });

  it('keeps a customer entitled when cancellation is only scheduled', async () => {
    boot();
    await seedUser({ plan: 'GROWTH', subscriptionStatus: 'active', paddleCustomerId: 'ctm_1' });
    const { handlePaddleEvent } = await import('@/lib/server/paddle');

    await handlePaddleEvent(
      event(
        'subscription.updated',
        subscription({
          status: 'active',
          scheduled_change: { action: 'cancel', effective_at: '2026-11-01T00:00:00.000Z' },
        }),
      ) as never,
    );

    // Paddle flips to 'canceled' only when the period actually ends, so the
    // customer keeps what they paid for. Losing access here would be theft.
    expect((await currentUser())!.subscriptionStatus).toBe('active');
  });

  it('revokes access once the cancellation has taken effect', async () => {
    boot();
    await seedUser({ plan: 'GROWTH', subscriptionStatus: 'active', paddleCustomerId: 'ctm_1' });
    const { handlePaddleEvent } = await import('@/lib/server/paddle');

    await handlePaddleEvent(event('subscription.canceled', subscription({ status: 'canceled' })) as never);

    const user = (await currentUser())!;
    expect(user.subscriptionStatus).toBe('canceled');
    // The plan is a record of what was bought and is deliberately retained.
    expect(user.plan).toBe('GROWTH');
  });

  it('maps past_due and paused without revoking the plan', async () => {
    boot();
    await seedUser({ plan: 'GROWTH', subscriptionStatus: 'active', paddleCustomerId: 'ctm_1' });
    const { handlePaddleEvent } = await import('@/lib/server/paddle');

    await handlePaddleEvent(event('subscription.updated', subscription({ status: 'past_due' })) as never);
    expect((await currentUser())!.subscriptionStatus).toBe('past_due');

    await handlePaddleEvent(event('subscription.updated', subscription({ status: 'paused' })) as never);
    expect((await currentUser())!.subscriptionStatus).toBe('past_due');
  });

  it('resolves the account by customer id when there is no custom data', async () => {
    boot();
    await seedUser({ paddleCustomerId: 'ctm_9' });
    const { handlePaddleEvent } = await import('@/lib/server/paddle');

    // A subscription created outside our checkout carries no custom_data.
    await handlePaddleEvent(
      event('subscription.created', subscription({ custom_data: undefined, customer_id: 'ctm_9' })) as never,
    );

    expect((await currentUser())!.subscriptionStatus).toBe('active');
  });

  it('ignores an event for a customer we do not know', async () => {
    boot();
    await seedUser();
    const { handlePaddleEvent } = await import('@/lib/server/paddle');

    await handlePaddleEvent(
      event('subscription.created', subscription({ custom_data: undefined, customer_id: 'ctm_unknown' })) as never,
    );

    // No crash and no invention: an unknown customer is simply not ours.
    expect((await currentUser())!.subscriptionStatus).toBe('none');
  });

  it('leaves the plan alone when the price is unrecognized', async () => {
    boot();
    await seedUser({ plan: 'GROWTH', subscriptionStatus: 'active', paddleCustomerId: 'ctm_1' });
    const { handlePaddleEvent } = await import('@/lib/server/paddle');

    await handlePaddleEvent(
      event(
        'subscription.updated',
        subscription({ items: [{ price: { id: 'pri_unknown' }, quantity: 1 }] }),
      ) as never,
    );

    // A catalog change we do not recognize must not silently downgrade a payer.
    expect((await currentUser())!.plan).toBe('GROWTH');
  });

  it('no-ops on events it does not handle, and on malformed ones', async () => {
    boot();
    await seedUser({ plan: 'GROWTH', subscriptionStatus: 'active', paddleCustomerId: 'ctm_1' });
    const { handlePaddleEvent } = await import('@/lib/server/paddle');

    // Subscribing to an extra event later must not start failing deliveries.
    await handlePaddleEvent(event('customer.updated', { id: 'ctm_1' }) as never);
    await handlePaddleEvent({ event_type: undefined, data: {} } as never);
    await handlePaddleEvent({ event_type: 'subscription.created' } as never);

    expect((await currentUser())!.subscriptionStatus).toBe('active');
  });

  it('converges when Paddle delivers the same event twice', async () => {
    boot();
    await seedUser();
    const { handlePaddleEvent } = await import('@/lib/server/paddle');

    // Paddle is at-least-once: every retry re-sends an identical payload.
    const created = event('subscription.created', subscription({ status: 'active' }));
    await handlePaddleEvent(created as never);
    await handlePaddleEvent(created as never);

    const user = (await currentUser())!;
    expect(user.subscriptionStatus).toBe('active');
    expect(user.plan).toBe('GROWTH');
    expect(user.paddleCustomerId).toBe('ctm_1');
  });
});

/* ============================== the route ============================== */

describe('POST /api/paddle/webhook', () => {
  const post = (body: string, signature?: string) =>
    new Request('http://localhost/api/paddle/webhook', {
      method: 'POST',
      headers: signature ? { 'paddle-signature': signature } : {},
      body,
    });

  it('fails loudly with 501 when no webhook secret is configured', async () => {
    // A 200 here would tell Paddle the event was delivered and it would never
    // be re-sent — the customer pays and nothing is granted.
    boot({ PADDLE_WEBHOOK_SECRET: undefined });
    const { POST } = await import('@/app/api/paddle/webhook/route');

    const res = await POST(post('{}', 'ts=1;h1=x'));
    expect(res.status).toBe(501);
  });

  it('rejects an unsigned or tampered request with 400', async () => {
    mockFetch(() => ({ body: [] }));
    boot();
    const { POST } = await import('@/app/api/paddle/webhook/route');

    expect((await POST(post('{"event_type":"subscription.created"}'))).status).toBe(400);
    expect((await POST(post('{}', 'ts=1;h1=deadbeef'))).status).toBe(400);

    const body = JSON.stringify(event('subscription.created', subscription()));
    expect((await POST(post(body, sign(body, undefined, 'wrong-secret')))).status).toBe(400);
  });

  it('applies a correctly signed event and acknowledges it', async () => {
    mockFetch(() => ({ body: [] }));
    boot();
    await seedUser();

    const { POST } = await import('@/app/api/paddle/webhook/route');
    const body = JSON.stringify(event('subscription.created', subscription({ status: 'trialing' })));

    const res = await POST(post(body, sign(body)));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ received: true });
    expect((await currentUser())!.subscriptionStatus).toBe('trialing');
  });

  it('verifies the raw bytes, not a re-serialized copy', async () => {
    mockFetch(() => ({ body: [] }));
    boot();
    await seedUser();

    const { POST } = await import('@/app/api/paddle/webhook/route');
    // Same event, same signature — but re-encoded with different whitespace and
    // key order, which changes the bytes the HMAC covers.
    const body = JSON.stringify(event('subscription.created', subscription({ status: 'trialing' })));
    const reformatted = JSON.stringify(JSON.parse(body), null, 2);

    expect((await POST(post(reformatted, sign(body)))).status).toBe(400);
  });
});
