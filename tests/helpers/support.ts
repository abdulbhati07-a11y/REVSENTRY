/**
 * Shared test support.
 *
 * Nothing in this file — or in any test that imports it — reaches the network
 * or a real service. Every scenario runs against a throwaway temp directory and
 * fabricated env values, so a stray `fetch` would fail loudly rather than hit
 * Supabase, Stripe, Shopify, Slack, Resend or Twilio.
 *
 * The values below are obvious test placeholders. No real secret ever appears
 * in this repository's test source.
 */

import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { vi } from 'vitest';
import type { MetricPoint } from '@/lib/server/types';

/** Placeholder that lib/server/env.ts refuses to accept in production. */
export const DEV_PLACEHOLDER_SECRET = 'dev-insecure-secret-change-me';

/** Deterministic, obviously-fake values. Never production credentials. */
export const TEST_SESSION_SECRET = `test-only-session-secret-${'a'.repeat(40)}`;
export const TEST_SHOPIFY_SECRET = 'test-only-shopify-api-secret';
export const TEST_STRIPE_WEBHOOK_SECRET = 'whsec_test_only_not_a_real_secret';

/**
 * The pair production requires for durable persistence (lib/server/env.ts).
 * `configured.supabase` is what the repository switches on, so tests that boot
 * with NODE_ENV=production must supply both or the startup guard fires.
 * Nothing ever fetches these — every Supabase call in the suite is mocked.
 */
export const TEST_SUPABASE_URL = 'https://test-only-project.supabase.co';
export const TEST_SUPABASE_SERVICE_ROLE_KEY = `test-only-service-role-key-${'b'.repeat(40)}`;

/** Both at once, for the many scenarios that just need production to boot. */
export const TEST_SUPABASE_ENV = {
  SUPABASE_URL: TEST_SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY: TEST_SUPABASE_SERVICE_ROLE_KEY,
} as const;

/**
 * The Paddle values production requires to build (lib/server/env.ts). Same role
 * as TEST_SUPABASE_ENV above: any scenario that boots with NODE_ENV=production
 * must supply these or assertPaddleBilling fires before the test's actual
 * subject is reached.
 *
 * 'sandbox' is the deliberate choice — a test environment that named 'live'
 * would be describing an account this suite must never touch. Nothing ever sends
 * these to Paddle.
 */
export const TEST_PADDLE_ENV = {
  PADDLE_ENVIRONMENT: 'sandbox',
  PADDLE_CLIENT_TOKEN: `test_only_client_token_${'c'.repeat(27)}`,
  PADDLE_WEBHOOK_SECRET: `test_only_ntfset_secret_${'d'.repeat(27)}`,
  PADDLE_PRICE_STARTER: 'pri_test_only_starter_month',
  PADDLE_PRICE_STARTER_ANNUAL: 'pri_test_only_starter_year',
  PADDLE_PRICE_GROWTH: 'pri_test_only_growth_month',
  PADDLE_PRICE_GROWTH_ANNUAL: 'pri_test_only_growth_year',
} as const;

/** Every variable the server layer reads, so each scenario starts from zero. */
const ENV_KEYS = [
  'APP_URL',
  'SESSION_SECRET',
  'SUPABASE_URL',
  'SUPABASE_SERVICE_ROLE_KEY',
  'SHOPIFY_API_KEY',
  'SHOPIFY_API_SECRET',
  'SHOPIFY_SCOPES',
  'SHOPIFY_API_VERSION',
  'STRIPE_SECRET_KEY',
  'STRIPE_WEBHOOK_SECRET',
  'STRIPE_PRICE_STARTER',
  'STRIPE_PRICE_GROWTH',
  'STRIPE_PRICE_SCALE',
  'PADDLE_ENVIRONMENT',
  'PADDLE_CLIENT_TOKEN',
  'PADDLE_API_KEY',
  'PADDLE_WEBHOOK_SECRET',
  'PADDLE_PRICE_STARTER',
  'PADDLE_PRICE_STARTER_ANNUAL',
  'PADDLE_PRICE_GROWTH',
  'PADDLE_PRICE_GROWTH_ANNUAL',
  'PADDLE_PRICE_SCALE',
  'PADDLE_PRICE_SCALE_ANNUAL',
  'ANTHROPIC_API_KEY',
  'ANTHROPIC_MODEL',
  'SLACK_WEBHOOK_URL',
  'RESEND_API_KEY',
  'ALERT_FROM_EMAIL',
  'TWILIO_ACCOUNT_SID',
  'TWILIO_AUTH_TOKEN',
  'TWILIO_FROM_NUMBER',
  'CRON_SECRET',
  'REVSENTRY_DATA_DIR',
  'STORE_ANALYTICS_CONFIG',
  'GA4_SERVICE_ACCOUNT_EMAIL',
  'GA4_SERVICE_ACCOUNT_PRIVATE_KEY',
  'META_ACCESS_TOKEN',
  'META_API_VERSION',
] as const;

const tempDirs: string[] = [];

export function makeTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'revsentry-test-'));
  tempDirs.push(dir);
  return dir;
}

/** Remove every temp directory this process created. */
export function cleanupTempDirs(): void {
  for (const dir of tempDirs.splice(0)) {
    try {
      rmSync(dir, { recursive: true, force: true });
    } catch {
      /* best effort — a locked file on Windows must not fail the suite */
    }
  }
}

/**
 * Clear all server env, apply `overrides`, point persistence at a fresh temp
 * dir, and drop the module registry.
 *
 * `vi.resetModules()` is what makes this work: env.ts and db.ts both read
 * `process.env` at import time, so the module must be re-imported *after* the
 * env is in place. Callers therefore use `await import(...)` rather than a
 * static import.
 */
export function resetEnv(overrides: Record<string, string | undefined> = {}): void {
  for (const key of ENV_KEYS) delete process.env[key];
  // NODE_ENV is declared readonly in @types/node's ProcessEnv.
  (process.env as Record<string, string>).NODE_ENV = 'test';
  process.env.REVSENTRY_DATA_DIR = makeTempDir();
  for (const [key, value] of Object.entries(overrides)) {
    // Assigning `undefined` to process.env stores the *string* "undefined", so
    // an explicit undefined has to mean "unset" rather than "set to junk".
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  vi.resetModules();
}

/**
 * Fresh, isolated module instances for a scenario. Pass the same specifier
 * more than once and the identical module instance is returned, so a route
 * handler and the repository it calls share one in-memory store.
 */
export async function loadServer<T>(specifier: string): Promise<T> {
  return (await import(/* @vite-ignore */ specifier)) as T;
}

/* ----------------------------- metric helpers ----------------------------- */

/**
 * `count` consecutive daily points, oldest first. `at(i)` supplies the metric
 * fields for day `i`; anything it omits defaults to zero.
 */
export function days(count: number, at: (index: number) => Partial<MetricPoint>): MetricPoint[] {
  return Array.from({ length: count }, (_, index) => ({
    date: new Date(Date.UTC(2026, 0, 1 + index)).toISOString().slice(0, 10),
    revenue: 0,
    orders: 0,
    refunds: 0,
    refundAmount: 0,
    ...at(index),
  }));
}

/**
 * A series whose trailing `baselineDays` days sit at `baseline` and whose last
 * day sits at `latest` — the shape every threshold test needs.
 */
export function ramp(
  baseline: number,
  latest: number,
  pick: (value: number) => Partial<MetricPoint>,
  baselineDays = 7,
): MetricPoint[] {
  return days(baselineDays + 1, (i) => pick(i < baselineDays ? baseline : latest));
}

/* ------------------------------ fetch mocking ----------------------------- */

export interface FetchCall {
  url: string;
  init: RequestInit;
  body: unknown;
}

export interface MockResponse {
  status?: number;
  body?: unknown;
  /**
   * Response headers, keyed case-insensitively — used by the Shopify pagination
   * tests to supply the `Link` header that carries the next `page_info` cursor.
   */
  headers?: Record<string, string>;
}

/**
 * Replace global fetch with a recorder. Returns the spy plus every call, so a
 * test can assert both the response handling *and* that nothing was requested
 * (e.g. that an unconfigured alert channel stays silent).
 */
export function mockFetch(handler: (url: string, init: RequestInit) => MockResponse) {
  const calls: FetchCall[] = [];
  const spy = vi.fn(async (input: unknown, init: RequestInit = {}) => {
    const url = String(input);
    calls.push({ url, init, body: init.body });
    const result = handler(url, init);
    const status = result.status ?? 200;
    return {
      ok: status >= 200 && status < 300,
      status,
      headers: {
        get: (name: string) => result.headers?.[name.toLowerCase()] ?? null,
      },
      json: async () => result.body ?? [],
      text: async () => (typeof result.body === 'string' ? result.body : JSON.stringify(result.body ?? '')),
    } as unknown as Response;
  });
  vi.stubGlobal('fetch', spy);
  return { spy, calls };
}
