/**
 * Global test guard.
 *
 * Every test in this suite must run offline against fabricated data. Rather than
 * trusting each file to stub `fetch`, the default is a `fetch` that throws: an
 * un-stubbed call fails the test instead of quietly reaching Supabase, Stripe,
 * Shopify, Slack, Resend, Twilio or the Anthropic API.
 *
 * Tests that need a transport install their own via `mockFetch()` from
 * ./helpers/support, which runs after this hook and overrides it.
 */

import { beforeEach, vi } from 'vitest';

beforeEach(() => {
  vi.stubGlobal('fetch', () => {
    throw new Error(
      'Blocked: this test attempted a real network request. Stub fetch with mockFetch() instead.',
    );
  });
});
