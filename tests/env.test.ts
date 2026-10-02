/**
 * APP_URL normalization (lib/server/env.ts).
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
import { TEST_SESSION_SECRET, cleanupTempDirs, resetEnv } from './helpers/support';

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
