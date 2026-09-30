/**
 * Priority 3 — webhook + OAuth signature verification.
 *
 * No network is touched: verifyStripeSignature / verifyWebhookHmac /
 * verifyOAuthHmac are pure crypto over strings we sign locally with the obvious
 * test placeholder secrets from tests/helpers/support.ts.
 *
 *   • Stripe signs `${t}.${body}` with STRIPE_WEBHOOK_SECRET (hex v1) and
 *     enforces a ±300s freshness window against replays.
 *   • Shopify webhooks sign the raw body with SHOPIFY_API_SECRET (base64).
 *   • Shopify OAuth signs the sorted `key=value` query pairs (hex), excluding
 *     hmac/signature.
 */

import { createHmac } from 'node:crypto';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
  TEST_SHOPIFY_SECRET,
  TEST_STRIPE_WEBHOOK_SECRET,
  cleanupTempDirs,
  mockFetch,
  resetEnv,
} from './helpers/support';

afterAll(cleanupTempDirs);

/* ================================= Stripe ================================= */

/** A Stripe module bound to the placeholder webhook secret. */
async function loadStripe() {
  resetEnv({
    NODE_ENV: 'test',
    STRIPE_SECRET_KEY: 'sk_test_only_not_real',
    STRIPE_WEBHOOK_SECRET: TEST_STRIPE_WEBHOOK_SECRET,
  });
  return import('@/lib/server/stripe');
}

const stripeHeader = (body: string, timestampSeconds: number, secret = TEST_STRIPE_WEBHOOK_SECRET) => {
  const v1 = createHmac('sha256', secret).update(`${timestampSeconds}.${body}`, 'utf8').digest('hex');
  return `t=${timestampSeconds},v1=${v1}`;
};

const nowSeconds = () => Math.floor(Date.now() / 1000);

describe('stripe — webhook signature', () => {
  const body = JSON.stringify({ id: 'evt_1', type: 'customer.subscription.updated' });

  it('accepts a valid signature with a fresh timestamp', async () => {
    const { verifyStripeSignature } = await loadStripe();
    expect(verifyStripeSignature(body, stripeHeader(body, nowSeconds()))).toBe(true);
  });

  it('rejects a missing signature header', async () => {
    const { verifyStripeSignature } = await loadStripe();
    expect(verifyStripeSignature(body, null)).toBe(false);
    expect(verifyStripeSignature(body, '')).toBe(false);
  });

  it('rejects a header with no v1 component', async () => {
    const { verifyStripeSignature } = await loadStripe();
    expect(verifyStripeSignature(body, `t=${nowSeconds()}`)).toBe(false);
  });

  it('rejects a signature computed with the wrong secret', async () => {
    const { verifyStripeSignature } = await loadStripe();
    const forged = stripeHeader(body, nowSeconds(), 'whsec_a_different_secret');
    expect(verifyStripeSignature(body, forged)).toBe(false);
  });

  it('rejects a tampered payload under a signature for the original', async () => {
    const { verifyStripeSignature } = await loadStripe();
    const ts = nowSeconds();
    const header = stripeHeader(body, ts);
    const tampered = JSON.stringify({ id: 'evt_1', type: 'customer.subscription.deleted' });
    expect(verifyStripeSignature(tampered, header)).toBe(false);
  });

  it('rejects a stale timestamp beyond the 300s tolerance (replay)', async () => {
    const { verifyStripeSignature } = await loadStripe();
    const stale = nowSeconds() - 301;
    // The signature is valid for that timestamp — only its age is the problem.
    expect(verifyStripeSignature(body, stripeHeader(body, stale))).toBe(false);
  });

  it('accepts a timestamp right at the edge of the tolerance', async () => {
    const { verifyStripeSignature } = await loadStripe();
    const edge = nowSeconds() - 299;
    expect(verifyStripeSignature(body, stripeHeader(body, edge))).toBe(true);
  });

  it('rejects a far-future timestamp', async () => {
    const { verifyStripeSignature } = await loadStripe();
    const future = nowSeconds() + 3_600;
    expect(verifyStripeSignature(body, stripeHeader(body, future))).toBe(false);
  });

  it('rejects a non-numeric timestamp', async () => {
    const { verifyStripeSignature } = await loadStripe();
    const v1 = createHmac('sha256', TEST_STRIPE_WEBHOOK_SECRET)
      .update(`not-a-number.${body}`, 'utf8')
      .digest('hex');
    expect(verifyStripeSignature(body, `t=not-a-number,v1=${v1}`)).toBe(false);
  });

  it('fails closed when no webhook secret is configured', async () => {
    resetEnv({ NODE_ENV: 'test', STRIPE_WEBHOOK_SECRET: undefined });
    const { verifyStripeSignature } = await import('@/lib/server/stripe');
    expect(verifyStripeSignature(body, stripeHeader(body, nowSeconds()))).toBe(false);
  });
});

/* ============================== Shopify webhook =========================== */

async function loadShopify() {
  resetEnv({
    NODE_ENV: 'test',
    SHOPIFY_API_KEY: 'test-only-shopify-api-key',
    SHOPIFY_API_SECRET: TEST_SHOPIFY_SECRET,
  });
  return import('@/lib/server/shopify');
}

const shopifyWebhookHmac = (body: string, secret = TEST_SHOPIFY_SECRET) =>
  createHmac('sha256', secret).update(body, 'utf8').digest('base64');

describe('shopify — webhook HMAC', () => {
  const body = JSON.stringify({ id: 12345, total_price: '42.00' });

  it('accepts a valid base64 HMAC', async () => {
    const { verifyWebhookHmac } = await loadShopify();
    expect(verifyWebhookHmac(body, shopifyWebhookHmac(body))).toBe(true);
  });

  it('rejects a missing HMAC header', async () => {
    const { verifyWebhookHmac } = await loadShopify();
    expect(verifyWebhookHmac(body, null)).toBe(false);
    expect(verifyWebhookHmac(body, '')).toBe(false);
  });

  it('rejects an HMAC computed with the wrong secret', async () => {
    const { verifyWebhookHmac } = await loadShopify();
    expect(verifyWebhookHmac(body, shopifyWebhookHmac(body, 'a-different-secret'))).toBe(false);
  });

  it('rejects a tampered body under a signature for the original', async () => {
    const { verifyWebhookHmac } = await loadShopify();
    const hmac = shopifyWebhookHmac(body);
    const tampered = JSON.stringify({ id: 12345, total_price: '9999.00' });
    expect(verifyWebhookHmac(tampered, hmac)).toBe(false);
  });
});

/* =============================== Shopify OAuth ============================ */

describe('shopify — OAuth HMAC', () => {
  /** Sign a set of query params the way Shopify does: sorted key=value, hex. */
  const signOAuth = (params: Record<string, string>, secret = TEST_SHOPIFY_SECRET) => {
    const message = Object.entries(params)
      .map(([k, v]) => `${k}=${v}`)
      .sort()
      .join('&');
    return createHmac('sha256', secret).update(message).digest('hex');
  };

  const build = (params: Record<string, string>, hmac: string) => {
    const sp = new URLSearchParams(params);
    sp.set('hmac', hmac);
    return sp;
  };

  it('accepts a correctly signed callback', async () => {
    const { verifyOAuthHmac } = await loadShopify();
    const params = { code: 'abc123', shop: 'demo.myshopify.com', state: 'nonce', timestamp: '1700000000' };
    expect(verifyOAuthHmac(build(params, signOAuth(params)))).toBe(true);
  });

  it('rejects a missing hmac parameter', async () => {
    const { verifyOAuthHmac } = await loadShopify();
    const sp = new URLSearchParams({ shop: 'demo.myshopify.com', code: 'abc123' });
    expect(verifyOAuthHmac(sp)).toBe(false);
  });

  it('rejects a tampered parameter', async () => {
    const { verifyOAuthHmac } = await loadShopify();
    const params = { code: 'abc123', shop: 'demo.myshopify.com', state: 'nonce' };
    const hmac = signOAuth(params);
    const forged = build({ ...params, shop: 'evil.myshopify.com' }, hmac);
    expect(verifyOAuthHmac(forged)).toBe(false);
  });

  it('excludes hmac and signature from the signed message', async () => {
    const { verifyOAuthHmac } = await loadShopify();
    // Sign only the real params, then add a `signature` that must be ignored.
    const params = { code: 'abc123', shop: 'demo.myshopify.com' };
    const sp = build(params, signOAuth(params));
    sp.set('signature', 'legacy-value-should-be-ignored');
    expect(verifyOAuthHmac(sp)).toBe(true);
  });
});

/* ============================== normalizeShop ============================ */

describe('shopify — normalizeShop', () => {
  let normalizeShop: (input: string) => string | null;

  beforeEach(async () => {
    ({ normalizeShop } = await loadShopify());
  });

  it('accepts a bare myshopify domain', () => {
    expect(normalizeShop('demo.myshopify.com')).toBe('demo.myshopify.com');
  });

  it('strips scheme and trailing path', () => {
    expect(normalizeShop('https://demo.myshopify.com/admin')).toBe('demo.myshopify.com');
  });

  it('lowercases and trims', () => {
    expect(normalizeShop('  DEMO.MyShopify.COM  ')).toBe('demo.myshopify.com');
  });

  it('rejects a non-myshopify domain', () => {
    expect(normalizeShop('demo.example.com')).toBeNull();
    expect(normalizeShop('evil.com/demo.myshopify.com')).toBeNull();
  });

  it('rejects an empty or malformed input', () => {
    expect(normalizeShop('')).toBeNull();
    expect(normalizeShop('.myshopify.com')).toBeNull();
  });
});

/* ============================ webhook routes ============================== */

/**
 * The routes are where the security boundary actually sits, so they are
 * exercised directly: each must verify the *received* bytes, not a re-encoded
 * copy, and must fail closed whenever its integration is unconfigured.
 */

describe('POST /api/stripe/webhook', () => {
  const post = (body: string, headers: Record<string, string> = {}) =>
    new Request('http://localhost/api/stripe/webhook', { method: 'POST', body, headers });

  it('answers 501 when billing is not configured', async () => {
    resetEnv({ NODE_ENV: 'test' });
    const { POST } = await import('@/app/api/stripe/webhook/route');
    expect((await POST(post('{}'))).status).toBe(501);
  });

  it('rejects a missing signature with 400', async () => {
    await loadStripe();
    const { POST } = await import('@/app/api/stripe/webhook/route');
    expect((await POST(post('{}'))).status).toBe(400);
  });

  it('rejects an invalid signature with 400', async () => {
    await loadStripe();
    const { POST } = await import('@/app/api/stripe/webhook/route');
    const res = await POST(post('{}', { 'stripe-signature': `t=${nowSeconds()},v1=deadbeef` }));
    expect(res.status).toBe(400);
  });

  it('rejects a signature that is valid for a different body', async () => {
    await loadStripe();
    // Both bodies are well-formed, so a passing signature would answer 200 — the
    // 400 can only come from the signature check itself.
    const signed = JSON.stringify({ type: 'ping', data: { object: {} } });
    const delivered = JSON.stringify({
      type: 'customer.subscription.deleted',
      data: { object: { customer: 'cus_test' } },
    });
    const { POST } = await import('@/app/api/stripe/webhook/route');

    const res = await POST(
      post(delivered, { 'stripe-signature': stripeHeader(signed, nowSeconds()) }),
    );
    expect(res.status).toBe(400);
  });

  it('accepts a correctly signed delivery', async () => {
    await loadStripe();
    const body = JSON.stringify({ type: 'ping', data: { object: {} } });
    const { POST } = await import('@/app/api/stripe/webhook/route');

    const res = await POST(post(body, { 'stripe-signature': stripeHeader(body, nowSeconds()) }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ received: true });
  });

  it('answers 400 rather than 500 when a verified event is malformed', async () => {
    await loadStripe();
    // Signature is genuine; the payload simply lacks `data.object`. The route
    // must contain that, or a malformed delivery becomes a server error.
    const body = JSON.stringify({ type: 'ping' });
    const { POST } = await import('@/app/api/stripe/webhook/route');

    const res = await POST(post(body, { 'stripe-signature': stripeHeader(body, nowSeconds()) }));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'Handler error.' });
  });
});

describe('POST /api/shopify/webhooks', () => {
  const post = (body: string, headers: Record<string, string> = {}) =>
    new Request('http://localhost/api/shopify/webhooks', { method: 'POST', body, headers });

  it('rejects every delivery when the Shopify app is not configured', async () => {
    resetEnv({ NODE_ENV: 'test' });
    const body = JSON.stringify({ id: 1 });
    const { POST } = await import('@/app/api/shopify/webhooks/route');

    // There is no shared secret to verify against, so nothing can be trusted.
    const res = await POST(post(body, { 'x-shopify-hmac-sha256': 'anything' }));
    expect(res.status).toBe(401);
  });

  it('rejects a missing HMAC with 401', async () => {
    await loadShopify();
    const { POST } = await import('@/app/api/shopify/webhooks/route');
    expect((await POST(post('{}'))).status).toBe(401);
  });

  it('rejects an invalid HMAC with 401', async () => {
    await loadShopify();
    const { POST } = await import('@/app/api/shopify/webhooks/route');
    const res = await POST(post('{}', { 'x-shopify-hmac-sha256': 'bm90LWEtcmVhbC1obWFj' }));
    expect(res.status).toBe(401);
  });

  it('rejects a tampered body under a signature for the original', async () => {
    await loadShopify();
    const signed = JSON.stringify({ id: 1, total_price: '10.00' });
    const delivered = JSON.stringify({ id: 1, total_price: '99999.00' });
    const { POST } = await import('@/app/api/shopify/webhooks/route');

    const res = await POST(
      post(delivered, { 'x-shopify-hmac-sha256': shopifyWebhookHmac(signed) }),
    );
    expect(res.status).toBe(401);
  });

  it('accepts a valid delivery for an unknown shop without doing any work', async () => {
    await loadShopify();
    const body = JSON.stringify({ id: 1 });
    const { POST } = await import('@/app/api/shopify/webhooks/route');

    const res = await POST(
      post(body, {
        'x-shopify-hmac-sha256': shopifyWebhookHmac(body),
        'x-shopify-shop-domain': 'unknown.myshopify.com',
      }),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, skipped: 'unknown shop' });
  });

  it('runs detection for a known shop without calling the Shopify Admin API', async () => {
    const { calls } = mockFetch(() => ({ body: [] }));
    await loadShopify();
    const db = await import('@/lib/server/db');
    // No access token, so the pipeline must skip ingestion entirely.
    await db.upsertStore({
      id: 's-1',
      userId: 'u-1',
      shopDomain: 'demo.myshopify.com',
      dropThresholdPct: 12,
    });

    const body = JSON.stringify({ id: 1 });
    const { POST } = await import('@/app/api/shopify/webhooks/route');
    const res = await POST(
      post(body, {
        'x-shopify-hmac-sha256': shopifyWebhookHmac(body),
        'x-shopify-shop-domain': 'demo.myshopify.com',
      }),
    );

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    // Nothing was ingested, so no Admin API call went out.
    expect(calls.filter((c) => c.url.includes('/admin/'))).toHaveLength(0);
  });

  it('disconnects the store on app/uninstalled instead of running the pipeline', async () => {
    const { calls } = mockFetch(() => ({ body: { orders: [] } }));
    await loadShopify();
    const db = await import('@/lib/server/db');
    await db.upsertStore({
      id: 's-2',
      userId: 'u-1',
      shopDomain: 'gone.myshopify.com',
      accessToken: 'shpat_revoked_by_uninstall',
      dropThresholdPct: 12,
    });

    const body = JSON.stringify({ shop_domain: 'gone.myshopify.com' });
    const { POST } = await import('@/app/api/shopify/webhooks/route');
    const res = await POST(
      post(body, {
        'x-shopify-hmac-sha256': shopifyWebhookHmac(body),
        'x-shopify-shop-domain': 'gone.myshopify.com',
        'x-shopify-topic': 'app/uninstalled',
      }),
    );

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, disconnected: true });
    // The token is revoked, so no Admin API call may go out.
    expect(calls.filter((c) => c.url.includes('/admin/'))).toHaveLength(0);

    const store = await db.findStoreByDomain('gone.myshopify.com');
    expect(store?.accessToken).toBeUndefined();
  });

  it('keeps the store connected and ingests on an order webhook', async () => {
    const { calls } = mockFetch(() => ({ body: { orders: [] } }));
    await loadShopify();
    const db = await import('@/lib/server/db');
    await db.upsertStore({
      id: 's-3',
      userId: 'u-1',
      shopDomain: 'live.myshopify.com',
      accessToken: 'shpat_still_valid',
      dropThresholdPct: 12,
    });

    const body = JSON.stringify({ id: 1 });
    const { POST } = await import('@/app/api/shopify/webhooks/route');
    const res = await POST(
      post(body, {
        'x-shopify-hmac-sha256': shopifyWebhookHmac(body),
        'x-shopify-shop-domain': 'live.myshopify.com',
        'x-shopify-topic': 'orders/create',
      }),
    );

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    // A token is present, so this one does ingest — the branch must not be
    // broad enough to swallow ordinary order traffic.
    expect(calls.filter((c) => c.url.includes('/admin/')).length).toBeGreaterThan(0);

    const store = await db.findStoreByDomain('live.myshopify.com');
    expect(store?.accessToken).toBe('shpat_still_valid');
  });

  it('still rejects an unsigned app/uninstalled', async () => {
    await loadShopify();
    const { POST } = await import('@/app/api/shopify/webhooks/route');
    // The uninstall branch sits behind the HMAC check, so an unsigned delivery
    // cannot disconnect a store.
    const res = await POST(
      post('{}', {
        'x-shopify-shop-domain': 'gone.myshopify.com',
        'x-shopify-topic': 'app/uninstalled',
      }),
    );
    expect(res.status).toBe(401);
  });
});
