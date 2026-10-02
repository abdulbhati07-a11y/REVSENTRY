/**
 * Server environment configuration.
 *
 * Every integration is optional: if its keys are absent, the app degrades
 * gracefully (auth + demo data still work) and `configured.*` reports false so
 * callers can no-op instead of crashing. Copy `.env.example` → `.env.local`
 * and fill in the pieces you want live.
 */

/**
 * Placeholder used when SESSION_SECRET is absent. Development runs on it
 * happily; production refuses to start with it (see assertSessionSecret below).
 */
const INSECURE_DEFAULT = 'dev-insecure-secret-change-me';

function get(name: string): string | undefined {
  const v = process.env[name];
  return v && v.length > 0 ? v : undefined;
}

export const env = {
  // Trailing slashes are stripped: this value is concatenated with paths
  // (`${appUrl}/api/shopify/callback`), so a stored `https://host/` would yield a
  // double slash and fail Shopify's exact-match redirect check.
  appUrl: (get('APP_URL') ?? 'http://localhost:3000').replace(/\/+$/, ''),
  // Used to sign session cookies. MUST be set to a long random string in prod.
  sessionSecret: get('SESSION_SECRET') ?? INSECURE_DEFAULT,

  // Persistence. When both are set, the repository talks to Supabase over
  // PostgREST; otherwise it falls back to the local JSON file store.
  supabase: {
    url: get('SUPABASE_URL'),
    serviceRoleKey: get('SUPABASE_SERVICE_ROLE_KEY'),
  },

  shopify: {
    apiKey: get('SHOPIFY_API_KEY'),
    apiSecret: get('SHOPIFY_API_SECRET'),
    scopes: get('SHOPIFY_SCOPES') ?? 'read_orders,read_products,read_reports',
    apiVersion: get('SHOPIFY_API_VERSION') ?? '2026-07',
  },

  stripe: {
    secretKey: get('STRIPE_SECRET_KEY'),
    webhookSecret: get('STRIPE_WEBHOOK_SECRET'),
    prices: {
      STARTER: get('STRIPE_PRICE_STARTER'),
      GROWTH: get('STRIPE_PRICE_GROWTH'),
      SCALE: get('STRIPE_PRICE_SCALE'),
    } as Record<string, string | undefined>,
  },

  anthropic: {
    apiKey: get('ANTHROPIC_API_KEY'),
    model: get('ANTHROPIC_MODEL') ?? 'claude-sonnet-4-5',
  },

  alerts: {
    slackWebhook: get('SLACK_WEBHOOK_URL'),
    resendApiKey: get('RESEND_API_KEY'),
    fromEmail: get('ALERT_FROM_EMAIL') ?? 'alerts@revsentry.app',
    twilio: {
      sid: get('TWILIO_ACCOUNT_SID'),
      token: get('TWILIO_AUTH_TOKEN'),
      from: get('TWILIO_FROM_NUMBER'),
    },
  },

  // Shared secret for the /api/detect cron endpoint.
  cronSecret: get('CRON_SECRET'),
};

export const configured = {
  supabase: Boolean(env.supabase.url && env.supabase.serviceRoleKey),
  shopify: Boolean(env.shopify.apiKey && env.shopify.apiSecret),
  stripe: Boolean(env.stripe.secretKey),
  anthropic: Boolean(env.anthropic.apiKey),
  slack: Boolean(env.alerts.slackWebhook),
  email: Boolean(env.alerts.resendApiKey),
  sms: Boolean(env.alerts.twilio.sid && env.alerts.twilio.token && env.alerts.twilio.from),
};

/* ------------------------ production guardrails ------------------------ */

/**
 * Session cookies are HMAC-signed with SESSION_SECRET (lib/server/auth.ts). If
 * production ever runs with the placeholder above — or with no secret at all —
 * anyone who has seen this repository can mint a valid session cookie for any
 * user id. That is a complete authentication bypass, so it is a hard failure
 * rather than a warning: refusing to serve is strictly better than serving
 * forgeable sessions.
 *
 * Reads process.env directly so the error can say precisely which of the three
 * bad states applies. The secret value itself is never logged or included.
 *
 * Development is deliberately untouched — the placeholder remains convenient
 * there, and NODE_ENV is 'development', so this returns immediately.
 *
 * Note this runs at module initialization, which Next also evaluates while
 * collecting page data during `next build`. A production build therefore needs
 * a valid SESSION_SECRET present too — which is the earliest, clearest place to
 * catch a missing secret on a host like Vercel.
 */
function assertSessionSecret(): void {
  if (process.env.NODE_ENV !== 'production') return;

  const raw = process.env.SESSION_SECRET;
  const ok = typeof raw === 'string' && raw.length > 0 && raw !== INSECURE_DEFAULT;
  if (ok) return;

  const state =
    !raw || raw.length === 0
      ? 'is missing or empty'
      : 'is still set to the development placeholder value';

  throw new Error(
    `[REVSENTRY] Refusing to start: SESSION_SECRET ${state}. ` +
      'Session cookies are signed with this value, so a missing or shared ' +
      'secret lets anyone forge a login for any account. Generate a unique ' +
      'one with `node scripts/gen-secret.mjs`, set SESSION_SECRET in your ' +
      "host's environment (both build and runtime), then restart.",
  );
}

assertSessionSecret();

/**
 * Persistence guardrail.
 *
 * lib/server/db.ts picks its backend purely from the environment: when
 * SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are both present it talks to
 * Supabase over PostgREST, and otherwise it falls back to a local JSON file at
 * REVSENTRY_DATA_DIR. That fallback is exactly right for local work and CI — no
 * credentials, no setup — but it is not survivable in production: on a
 * serverless host the filesystem is per-invocation and ephemeral, so every
 * account, store, metric point and alert written there is gone by the next cold
 * start. Worse, it fails *quietly*: signup returns 201, the session cookie is
 * valid, and the user simply does not exist the next time they load the page.
 *
 * So production refuses to start without the durable backend — the same
 * treatment, for the same reason, as a missing SESSION_SECRET above. A missing
 * database and a forgeable session are both silent catastrophes, and refusing
 * to boot is strictly better than discovering either one from a customer.
 *
 * Naming the variable makes the fix obvious without ever printing its value.
 * Development is untouched: NODE_ENV is not 'production' there, so the local
 * file backend remains the zero-setup default it has always been.
 */
function assertProductionPersistence(): void {
  if (process.env.NODE_ENV !== 'production') return;
  if (configured.supabase) return;

  const missing = [
    !env.supabase.url && 'SUPABASE_URL',
    !env.supabase.serviceRoleKey && 'SUPABASE_SERVICE_ROLE_KEY',
  ]
    .filter(Boolean)
    .join(' and ');

  throw new Error(
    `[REVSENTRY] Refusing to start: production persistence is not configured ` +
      `(${missing} missing). Without both Supabase variables the repository ` +
      'falls back to a local JSON file, whose filesystem is ephemeral on a ' +
      'serverless host — accounts, stores, metrics and alerts written there ' +
      'are lost on the next cold start, silently. Set SUPABASE_URL and ' +
      "SUPABASE_SERVICE_ROLE_KEY in your host's environment (both build and " +
      'runtime), apply schema.sql to the database, then restart. See ' +
      'DEPLOYMENT.md §2.',
  );
}

assertProductionPersistence();
