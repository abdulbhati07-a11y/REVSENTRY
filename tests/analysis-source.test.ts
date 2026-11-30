import { afterAll, expect, it } from 'vitest';
import { cleanupTempDirs, mockFetch, resetEnv } from './helpers/support';
import type { Signal } from '@/lib/server/detection';
afterAll(cleanupTempDirs);
const signal: Signal = { metric: 'revenue', label: 'REVENUE', currentValue: 70, baselineValue: 100, deltaPct: -30, severity: 'warn', harmfulDirection: 'down' };
it('labels rules and does not fabricate confidence without an AI key', async () => {
  resetEnv({ NODE_ENV: 'test' });
  const analysis = await (await import('@/lib/server/ai')).analyzeCause(signal, { shopDomain: 'test.myshopify.com' }, []);
  expect(analysis.source).toBe('rules');
  expect(analysis.confidence).toBeUndefined();
  expect(analysis.cause).toContain('not been verified');
});
it('discards uncalibrated model confidence and marks AI output unverified', async () => {
  resetEnv({ NODE_ENV: 'test', ANTHROPIC_API_KEY: 'test-only' });
  mockFetch(() => ({ body: { content: [{ text: JSON.stringify({ cause: 'A possible traffic change; cause unverified.', action: 'Review sessions.', confidence: 99 }) }] } }));
  const analysis = await (await import('@/lib/server/ai')).analyzeCause(signal, { shopDomain: 'test.myshopify.com' }, []);
  expect(analysis.source).toBe('ai');
  expect(analysis.confidence).toBeUndefined();
  expect(analysis.cause).toMatch(/^Unverified AI suggestion/);
});
it('falls back to labelled rules on malformed AI output', async () => {
  resetEnv({ NODE_ENV: 'test', ANTHROPIC_API_KEY: 'test-only' });
  mockFetch(() => ({ body: { content: [{ text: '{"cause":{},"action":null}' }] } }));
  expect((await (await import('@/lib/server/ai')).analyzeCause(signal, { shopDomain: 'test.myshopify.com' }, [])).source).toBe('rules');
});
