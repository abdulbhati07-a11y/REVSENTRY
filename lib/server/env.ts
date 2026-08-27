/**
 * Server environment configuration.
 *
 * Every integration is optional: if its keys are absent, the app degrades
 * gracefully (auth + demo data still work) and `configured.*` reports false so
 * callers can no-op instead of crashing. Copy `.env.example` → `.env.local`
 * and fill in the pieces you want live.
 */

function get(name: string): string | undefined {
  const v = process.env[name];
  return v && v.length > 0 ? v : undefined;
}

export const env = {
  appUrl: get('APP_URL') ?? 'http://localhost:3000',
  // Used to sign session cookies. MUST be set to a long random string in prod.
  sessionSecret: get('SESSION_SECRET') ?? 'dev-insecure-secret-change-me',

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
    apiVersion: get('SHOPIFY_API_VERSION') ?? '2024-10',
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

// Fail loud in production if the session secret was never set — an unset secret
// means every deploy can forge every other deploy's session cookies.
const INSECURE_DEFAULT = 'dev-insecure-secret-change-me';
if (process.env.NODE_ENV === 'production' && env.sessionSecret === INSECURE_DEFAULT) {
  // eslint-disable-next-line no-console
  console.error(
    '[REVSENTRY] SESSION_SECRET is unset in production. Sessions are insecure. ' +
      'Generate one with `node scripts/gen-secret.mjs` and set SESSION_SECRET.',
  );
}
