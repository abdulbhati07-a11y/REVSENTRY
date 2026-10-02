/**
 * Server environment configuration (lib/server/env.ts): APP_URL normalization,
 * and the production guard on the Paddle billing variables.
 *
 * APP_URL is concatenated with paths — `${appUrl}/api/shopify/callback`,
 * `${appUrl}/api/shopify/webhooks`, the Stripe return URLs — and Shopify matches
 * its allowed redirection URL exactly. A stored `https://host/` therefore
 * produces a double slash that fails that match, which is a confusing way to
 * lose OAuth. The value is normalized on read so a pasted trailing slash cannot
 * break the install flow.
 *
 * Nothing here touches the network; the module is re-imported per case so each
 * value is read fresh from the environment.
 */

import { afterAll, describe, expect, it } from 'vitest';
import {
  TEST_PADDLE_ENV,
  TEST_SESSION_SECRET,
  TEST_SUPABASE_ENV,
  cleanupTempDirs,
  resetEnv,
} from './helpers/support';

afterAll(cleanupTempDirs);

async function appUrl(value: string | undefined): Promise<string> {
  resetEnv({ NODE_ENV: 'test', SESSION_SECRET: TEST_SESSION_SECRET, APP_URL: value });
  const { env } = await import('@/lib/server/env');
  return env.appUrl;
}

describe('APP_URL normalization', () => {
  it('strips trailing slashes so path concatenation cannot double up', async () => {
    expect(await appUrl('https://revsentry.org/')).toBe('https://revsentry.org');
    expect(await appUrl('https://revsentry.org///')).toBe('https://revsentry.org');
  });

  it('leaves a clean origin untouched', async () => {
    expect(await appUrl('https://revsentry.org')).toBe('https://revsentry.org');
  });

  it('falls back to localhost when unset', async () => {
    expect(await appUrl(undefined)).toBe('http://localhost:3000');
  });
});

/* ========================= Paddle billing guard ========================== */

/**
 * Production must refuse to build without a configured Paddle account, for the
 * same reason it refuses without SESSION_SECRET or Supabase: every Paddle
 * misconfiguration fails *quietly*. A missing token leaves the Subscribe buttons
 * inert, and a wrong environment shows a live customer a test checkout that
 * cannot charge them — or charges a developer for real.
 *
 * Each case boots a complete, valid production environment and breaks exactly
 * one thing, so the failure it produces can only be the guard under test.
 */
async function bootProduction(overrides: Record<string, string | undefined> = {}) {
  resetEnv({
    NODE_ENV: 'production',
    SESSION_SECRET: TEST_SESSION_SECRET,
    ...TEST_SUPABASE_ENV,
    ...TEST_PADDLE_ENV,
    ...overrides,
  });
  return import('@/lib/server/env')
    .then((mod) => ({ env: mod.env, error: undefined as Error | undefined }))
    .catch((err: Error) => ({ env: undefined, error: err }));
}

describe('env — Paddle billing guard', () => {
  it('loads in production when the Paddle config is complete', async () => {
    const { env, error } = await bootProduction();
    expect(error).toBeUndefined();
    expect(env?.paddle.clientToken).toBe(TEST_PADDLE_ENV.PADDLE_CLIENT_TOKEN);
    expect(env?.paddle.prices.STARTER.month).toBe(TEST_PADDLE_ENV.PADDLE_PRICE_STARTER);
  });

  it('refuses to build when PADDLE_ENVIRONMENT is unset', async () => {
    const { error } = await bootProduction({ PADDLE_ENVIRONMENT: undefined });
    expect(error?.message).toContain('PADDLE_ENVIRONMENT');
  });

  it('rejects any environment other than exactly "sandbox" or "live"', async () => {
    // 'Sandbox' and 'production' are the tempting typos; both would otherwise be
    // coerced into one account or the other.
    for (const value of ['production', 'Sandbox', 'SANDBOX', 'test', 'staging', 'dev']) {
      const { error } = await bootProduction({ PADDLE_ENVIRONMENT: value });
      expect(error, `"${value}" must be rejected`).toBeInstanceOf(Error);
      expect(error?.message).toContain('PADDLE_ENVIRONMENT');
    }
  });

  it('accepts both real environment values', async () => {
    for (const value of ['sandbox', 'live']) {
      const { error } = await bootProduction({ PADDLE_ENVIRONMENT: value });
      expect(error, `"${value}" must be accepted`).toBeUndefined();
    }
  });

  it('refuses to build when the client token is missing', async () => {
    const { error } = await bootProduction({ PADDLE_CLIENT_TOKEN: undefined });
    expect(error?.message).toContain('PADDLE_CLIENT_TOKEN');
  });

  it('refuses to build when the webhook secret is missing', async () => {
    // Without it the webhook answers 501, Paddle exhausts its retry budget, and
    // a customer is charged for a subscription that was never granted.
    const { error } = await bootProduction({ PADDLE_WEBHOOK_SECRET: undefined });
    expect(error?.message).toContain('PADDLE_WEBHOOK_SECRET');
  });

  it('refuses to build when a self-serve price ID is missing', async () => {
    const { error } = await bootProduction({ PADDLE_PRICE_GROWTH: undefined });
    expect(error?.message).toContain('GROWTH');
  });

  it('does not require the demo tier, which has no checkout', async () => {
    // SCALE is sold by demo (SELF_SERVE_PLANS in lib/paddle.ts), so demanding
    // its IDs would block a deployment over variables nothing reads.
    const { error } = await bootProduction({
      PADDLE_PRICE_SCALE: undefined,
      PADDLE_PRICE_SCALE_ANNUAL: undefined,
    });
    expect(error).toBeUndefined();
  });

  it('names the offending variables without echoing their values', async () => {
    const { error } = await bootProduction({ PADDLE_CLIENT_TOKEN: undefined });
    expect(error?.message).toContain('PADDLE_CLIENT_TOKEN');
    expect(error?.message).toContain('paddle-setup.mjs');
    // A misconfiguration report must never become a credential leak.
    expect(error?.message).not.toContain(TEST_SESSION_SECRET);
    expect(error?.message).not.toContain(TEST_PADDLE_ENV.PADDLE_PRICE_STARTER);
  });
});
