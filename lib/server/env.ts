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
    // `read_orders` alone. `read_products` and `read_reports` were requested
    // but never called — nothing in this codebase hits the products or reports
    // endpoints — and Shopify's app review rejects a scope the app cannot
    // justify. An unused scope is also a standing liability for the merchant
    // who has to approve it. Add one back only alongside the call that needs it.
    scopes: get('SHOPIFY_SCOPES') ?? 'read_orders',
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

  paddle: {
    // Which Paddle account this deployment is allowed to talk to. Deliberately
    // NOT defaulted: a default of `sandbox` would silently take no money in
    // production, and a default of `live` would silently take real money in
    // development. Both are worse than refusing to build, so the value is read
    // verbatim and validated in assertPaddleBilling below.
    environment: get('PADDLE_ENVIRONMENT'),
    // Public by design. Paddle.js runs in the browser holding this token; it is
    // a client-side identifier, NOT the API key, and the two are never
    // interchangeable. The API key stays server-side only.
    clientToken: get('PADDLE_CLIENT_TOKEN'),
    apiKey: get('PADDLE_API_KEY'),
    webhookSecret: get('PADDLE_WEBHOOK_SECRET'),
    prices: {
      STARTER: {
        month: get('PADDLE_PRICE_STARTER'),
        year: get('PADDLE_PRICE_STARTER_ANNUAL'),
      },
      GROWTH: {
        month: get('PADDLE_PRICE_GROWTH'),
        year: get('PADDLE_PRICE_GROWTH_ANNUAL'),
      },
      // SCALE is sold by demo, not self-serve, so its IDs are optional — see
      // SELF_SERVE_PLANS in lib/paddle.ts. Present here so wiring it up later is
      // an env change rather than a code change.
      SCALE: {
        month: get('PADDLE_PRICE_SCALE'),
        year: get('PADDLE_PRICE_SCALE_ANNUAL'),
      },
    } as Record<string, { month: string | undefined; year: string | undefined }>,
  },

  anthropic: {
    apiKey: get('ANTHROPIC_API_KEY'),
    model: get('ANTHROPIC_MODEL') ?? 'claude-sonnet-4-5',
  },

  alerts: {
    slackWebhook: get('SLACK_WEBHOOK_URL'),
    resendApiKey: get('RESEND_API_KEY'),
    // Deliberately no fallback address. Resend only sends from a domain the
    // account has verified, so an invented default would not work — it would
    // simply move the failure from configuration to send time, where the alert
    // is already written and the only trace is a caught non-2xx. Unset therefore
    // means the email channel is off; `configured.email` below requires this.
    fromEmail: get('ALERT_FROM_EMAIL'),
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
  // Both halves matter: the environment decides which account, the token is what
  // actually opens checkout. One without the other is not a working setup.
  paddle: Boolean(env.paddle.environment && env.paddle.clientToken),
  // The webhook destination has its own secret (`pdl_ntfset_…`), which is
  // neither the client token nor the API key. The webhook route needs this one
  // and nothing else, so it is checked separately.
  paddleWebhook: Boolean(env.paddle.webhookSecret),
  // Server-side Paddle calls — currently only minting a customer portal link so
  // a subscriber can manage their own plan. Separate from `paddle` above, which
  // is the browser-facing checkout setup, and deliberately NOT part of the
  // production guardrail: without it the Manage billing button returns a 501 and
  // says so, and Paddle's own receipt emails still carry a portal link, so this
  // degrades loudly rather than silently. A missing webhook secret grants
  // nothing to a paying customer; a missing API key only removes a convenience.
  paddleApi: Boolean(env.paddle.apiKey && env.paddle.environment),
  anthropic: Boolean(env.anthropic.apiKey),
  slack: Boolean(env.alerts.slackWebhook),
  // Both halves, like `sms` above: the key authenticates the account, but the
  // from-address is what Resend validates against that account's verified
  // domains. A key without an address is a channel that would only ever fail.
  email: Boolean(env.alerts.resendApiKey && env.alerts.fromEmail),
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

/**
 * Billing guardrail.
 *
 * Paddle is the only way this product takes money, and every one of its settings
 * fails quietly when wrong. A missing client token means the Subscribe buttons
 * do nothing. A missing webhook secret means customers are charged and granted
 * nothing. An `environment` that silently defaults to sandbox means a live
 * customer is shown a test checkout that cannot charge them. One that defaults
 * to live means a developer clicking through a test buys a real subscription.
 *
 * None of those announce themselves — they surface as "checkout is broken" or,
 * worse, as a charge nobody expected. So this follows SESSION_SECRET and
 * SUPABASE: production refuses to build.
 *
 * The environment value is matched exactly rather than coerced. 'Sandbox',
 * 'test', 'staging' and 'production' are all rejected, because guessing which
 * account a string means is precisely the failure this exists to prevent.
 *
 * Only the self-serve plans are required. SCALE is sold by demo (see
 * SELF_SERVE_PLANS in lib/paddle.ts), so demanding its price IDs would block a
 * deployment over variables nothing reads.
 *
 * Development and test are untouched: NODE_ENV is not 'production' there, and
 * `next build` evaluates this at module init, which is the earliest point a
 * misconfigured host can be caught.
 */
function assertPaddleBilling(): void {
  if (process.env.NODE_ENV !== 'production') return;

  const problems: string[] = [];

  const environment = env.paddle.environment;
  if (environment !== 'sandbox' && environment !== 'live') {
    problems.push(
      environment
        ? `PADDLE_ENVIRONMENT is "${environment}" and must be exactly "sandbox" or "live"`
        : 'PADDLE_ENVIRONMENT is unset (it must be exactly "sandbox" or "live")',
    );
  }
  if (!env.paddle.clientToken) {
    problems.push('PADDLE_CLIENT_TOKEN is unset');
  }
  // Without this the webhook route answers 501 and Paddle retries until its
  // budget runs out, so subscriptions would be paid for and never granted —
  // money taken, nothing delivered, and no error anywhere. That is the worst
  // silent failure in the system, which is precisely what this guard is for.
  if (!env.paddle.webhookSecret) {
    problems.push('PADDLE_WEBHOOK_SECRET is unset');
  }
  for (const plan of ['STARTER', 'GROWTH']) {
    const ids = env.paddle.prices[plan];
    if (!ids.month || !ids.year) {
      problems.push(`${plan} price IDs (PADDLE_PRICE_${plan} / PADDLE_PRICE_${plan}_ANNUAL)`);
    }
  }

  if (problems.length === 0) return;

  throw new Error(
    '[REVSENTRY] Refusing to start: Paddle billing is not configured — ' +
      problems.join('; ') +
      '. Paddle is how this product is paid, and every misconfiguration here ' +
      'fails silently: a missing token leaves the Subscribe buttons inert, and ' +
      'a wrong environment shows customers a test checkout (or charges a ' +
      'developer for real). Run `node scripts/paddle-setup.mjs` against the ' +
      "sandbox to create the catalog, then set these in your host's " +
      'environment for both build and runtime. See DEPLOYMENT.md §4.',
  );
}

assertPaddleBilling();
