import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

/**
 * Deliberately minimal: the suite only exercises server-side logic
 * (`lib/server/*` + route handlers), so the node environment is enough — no
 * jsdom, no browser runner, no snapshot machinery.
 *
 * `pool: 'forks'` keeps each test file in its own process. Several modules here
 * read `process.env` at import time (lib/server/env.ts, lib/server/db.ts), so
 * process-level isolation is what makes the env-per-file setup in
 * tests/helpers/support.ts reliable.
 *
 * `unstubGlobals` matters for the same reason: tests/setup.ts replaces `fetch`
 * with a throwing stub before every test, so that override must be cleared each
 * time rather than left in place from a previous test.
 */
export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    setupFiles: ['./tests/setup.ts'],
    pool: 'forks',
    restoreMocks: true,
    unstubGlobals: true,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary'],
      // Only the server layer is meaningfully unit-testable; UI components are
      // covered by the production build, not by this suite.
      include: ['lib/server/**/*.ts'],
      exclude: ['lib/server/**/*.d.ts'],
    },
  },
});
