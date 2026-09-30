# REVSENTRY — Production Deployment

Everything ships zero-dependency: auth, sessions, Shopify OAuth/ingestion, Stripe
billing, drop detection, AI cause analysis and alert delivery are built on
`node:crypto` + `fetch`. This runbook covers the provisioning each live
integration needs. Nothing here is required to run locally — with no keys set,
the app runs on demo data and every integration cleanly no-ops.

Copy `.env.example` → `.env.local` (local) or set the same vars in your host's
dashboard (production) as you work through the sections below.

---

## 1. Core secrets

```bash
node scripts/gen-secret.mjs        # prints a 96-char hex secret
```

Set:

- `SESSION_SECRET` — the generated value. Signs session cookies. In production
  the server **refuses to start** if it is missing, empty, or still the dev
  default (`assertSessionSecret` in `lib/server/env.ts`), because a shared secret
  lets anyone forge a session for any account. The check runs at module init, so
  it must be set for **both** the build and the runtime environment.
- `APP_URL` — the public origin, e.g. `https://revsentry.app`. Used to build the
  Shopify OAuth redirect, webhook address, and Stripe success/cancel URLs. It
  **must** match the deployed origin or OAuth and billing redirects break.

---

## 2. Persistence

`lib/server/db.ts` is one narrow repository API with **two interchangeable
backends**, chosen purely by environment — no code change is needed to switch:

- **Supabase / Postgres** — active whenever `SUPABASE_URL` and
  `SUPABASE_SERVICE_ROLE_KEY` are both set. **This is the only supported
  production persistence backend**: durable, multi-instance safe, and
  serverless friendly.
- **Local JSON file** — the fallback when those are unset, at
  `.data/revsentry.json`. **Development and test only.** It is single-instance,
  and its filesystem is ephemeral on a serverless host.

Production therefore **requires** both Supabase variables. If either is missing
the server **refuses to start** (`assertProductionPersistence` in
`lib/server/env.ts`), because the fallback would fail *silently* rather than
loudly: signup returns 201 and the session cookie is valid, but the account is
gone by the next cold start. `REVSENTRY_DATA_DIR` does **not** provide a
supported production persistence path — pointing it at a persistent disk
(Fly.io volume, Render disk, a VM, a container with a mounted volume) does not
exempt a deployment from that guard. It remains useful for local work and tests
only. There is deliberately no opt-in flag to run the filesystem backend in
production: Supabase is the single supported production backend.

Every repository function is already `async` on both paths, so callers are
identical either way.

`schema.sql` can be applied with any PostgreSQL client — shown here with the
`psql` CLI. It is a generic example of running the file: the application itself
never reads `DATABASE_URL` and ships no database driver, talking to Postgres
only over PostgREST via `SUPABASE_URL`.

```bash
psql "$DATABASE_URL" -f schema.sql
```

### Supabase quickstart

`schema.sql` runs as-is on Supabase (it's plain Postgres). Steps:

1. Create a project at [supabase.com](https://supabase.com).
2. **SQL Editor → New query →** paste `schema.sql` → **Run**. This creates the
   `users`, `stores`, `metric_points`, and `alerts` tables.
3. Grab credentials from **Project Settings** → **API** → `Project URL` +
   `service_role` key → set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
4. Keep the `service_role` key server-side only — never `NEXT_PUBLIC_*`. It
   bypasses RLS, so leave **RLS enabled with no policies** on all four tables:
   server routes keep full access via `service_role`, while the `anon` key gets
   nothing if it ever reaches a browser. Do not add policies, and do not use the
   `anon` key anywhere in this app — no client ever queries Postgres directly.

Setting those two Supabase variables is all that is required. The REST/fetch
adapter is already implemented in `lib/server/supabase.ts` (`apikey` +
`Authorization` headers against `{SUPABASE_URL}/rest/v1/<table>`), and
`lib/server/db.ts` routes to it automatically. **No code change and no DB driver
dependency.** The JSON-file backend remains as the no-credentials fallback for
local work.

---

## 3. Shopify

1. Create an app in the [Shopify Partners](https://partners.shopify.com)
   dashboard (custom or public).
2. Set the **Allowed redirection URL** to `{APP_URL}/api/shopify/callback`.
3. Copy the API key/secret into `SHOPIFY_API_KEY` / `SHOPIFY_API_SECRET`.
   Scopes default to `read_orders,read_products,read_reports` (`SHOPIFY_SCOPES`).
4. **Webhooks register themselves.** On a successful OAuth install the callback
   calls `registerWebhooks()` (`lib/server/shopify.ts`), subscribing
   `orders/create`, `orders/updated`, `refunds/create`, and `app/uninstalled`
   to `{APP_URL}/api/shopify/webhooks`. No manual webhook setup required; the
   endpoint verifies each delivery's HMAC before running the pipeline.

Install flow for a merchant: sign in → `/app` → **Connect Shopify** → enter
`store.myshopify.com` → consent → redirected back with data ingested.

---

## 4. Stripe

1. Set `STRIPE_SECRET_KEY`.
2. Create the three recurring monthly prices (amounts mirror `lib/constants`
   PRICING — $29 / $59 / $99):

   ```bash
   STRIPE_SECRET_KEY=sk_live_xxx node scripts/stripe-setup.mjs
   ```

   Paste the printed IDs into `STRIPE_PRICE_STARTER` / `_GROWTH` / `_SCALE`.
3. Add a webhook endpoint at `{APP_URL}/api/stripe/webhook` for events
   `checkout.session.completed`, `customer.subscription.created`,
   `customer.subscription.updated`, `customer.subscription.deleted`. Copy its
   signing secret into `STRIPE_WEBHOOK_SECRET` (the route verifies the
   `t=…,v1=…` signature before applying any change).

Checkout uses a 14-day trial; the billing portal is wired at
`/api/stripe/portal`.

---

## 5. Scheduled detection

The sweep is served at `/api/detect` on **both verbs**, backed by a single
implementation (`runSweep` in `app/api/detect/route.ts`) so the two cannot drift
apart. It runs the full ingest → detect → analyze → alert pipeline for every
connected store, guarded by `Authorization: Bearer $CRON_SECRET`. `POST` is the
verb to schedule against; `GET` exists for Vercel Cron.

```bash
node scripts/gen-secret.mjs        # use for CRON_SECRET too
```

- **GitHub Actions** — the default. `.github/workflows/detect.yml` runs every 15
  minutes and POSTs the endpoint, so the host needs **no** cron configuration.
  Set two repository secrets: `APP_URL` and `CRON_SECRET`. Note GitHub disables
  scheduled workflows after 60 days of repository inactivity.
- **Vercel Cron** — only on a Pro plan or above. Hobby permits cron jobs that run
  at most **once per day**; a more frequent entry in `vercel.json` fails the
  deployment outright. On Pro, add back the `crons` block (the GET verb exists
  for exactly this — Vercel Cron cannot be configured to POST) and delete the
  Actions workflow. Vercel then sends `Authorization: Bearer $CRON_SECRET`
  automatically.
- **Any scheduler** — point it at `POST /api/detect`:

  ```bash
  curl -X POST "$APP_URL/api/detect" -H "Authorization: Bearer $CRON_SECRET"
  ```

Neither verb is publicly executable in production. Both use the same
`CRON_SECRET` bearer authentication, and the verb grants no trust — GET is
authenticated exactly like POST: a missing or incorrect bearer is rejected
(401). If `CRON_SECRET` is unset the endpoint **fails closed in production**
(503) rather than running open. An unauthenticated sweep would run a full
ingest → detect → alert pass over every connected store — burning Shopify Admin
API quota and sending real Slack/SMS/email alerts to customers. It stays
callable unauthenticated in local development only.

---

## 6. Alerts & AI (optional)

All optional; each channel is plan-gated at runtime and no-ops when unset.

- `ANTHROPIC_API_KEY` (+ `ANTHROPIC_MODEL`) — AI cause analysis. Without it a
  deterministic heuristic is used, so alerts still explain themselves.
- `SLACK_WEBHOOK_URL` — Slack incoming webhook.
- `RESEND_API_KEY` (+ `ALERT_FROM_EMAIL`) — email.
- `TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN` / `TWILIO_FROM_NUMBER` — SMS.

Plan → channels: Starter = email; Growth/Scale = Slack + email + SMS.

---

## Verify

```bash
node_modules/.bin/tsc --noEmit
node_modules/.bin/next lint
node_modules/.bin/next build
```
