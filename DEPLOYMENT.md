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

- `SESSION_SECRET` — the generated value. Signs session cookies; if it stays at
  the dev default in production the server logs a loud warning at boot
  (`lib/server/env.ts`) because unset means forgeable sessions.
- `APP_URL` — the public origin, e.g. `https://revsentry.app`. Used to build the
  Shopify OAuth redirect, webhook address, and Stripe success/cancel URLs. It
  **must** match the deployed origin or OAuth and billing redirects break.

---

## 2. Persistence

The default store is a JSON file (`lib/server/db.ts`) at `.data/revsentry.json`.
It's perfect for local/single-instance but **does not persist on serverless**
(ephemeral, per-invocation filesystem). Two production options:

- **Writable volume** — run on a host with a persistent disk (Fly.io volume,
  Render disk, a VM, a container with a mounted volume) and point
  `REVSENTRY_DATA_DIR` at it. No code change.
- **Managed database** — apply `schema.sql` to Postgres (Neon/Supabase/RDS) and
  back the repository in `lib/server/db.ts` with an async Postgres adapter. The
  repository API is deliberately narrow (findUserByEmail, upsertStore,
  upsertMetrics, insertAlert, …) so only that module's internals change; callers
  keep their shapes. This step needs a DB driver dependency, so install it where
  disk allows (`npm i postgres` or `npm i @neondatabase/serverless`).

```bash
psql "$DATABASE_URL" -f schema.sql
```

### Supabase quickstart

`schema.sql` runs as-is on Supabase (it's plain Postgres). Steps:

1. Create a project at [supabase.com](https://supabase.com).
2. **SQL Editor → New query →** paste `schema.sql` → **Run**. This creates the
   `users`, `stores`, `metric_points`, and `alerts` tables.
3. Grab credentials from **Project Settings**:
   - REST path (zero-dependency, recommended): **API** → `Project URL` +
     `service_role` key → set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
   - Driver path: **Database** → Connection string (use the **Session pooler**
     URI for serverless) → set `DATABASE_URL`.
4. Keep the `service_role` key server-side only — never `NEXT_PUBLIC_*`. It
   bypasses RLS, so leave **RLS enabled with no policies** on all four tables:
   server routes keep full access via `service_role`, while the `anon` key gets
   nothing if it ever reaches a browser. Do not add policies, and do not use the
   `anon` key anywhere in this app — no client ever queries Postgres directly.

One code change is required to switch backends: the repository in
`lib/server/db.ts` becomes **async** (network calls replace synchronous file
reads), so its callers `await` it. The API routes are already `async`, so this
is mechanical. Two adapter shapes:

- **REST/fetch** (no new dependency, matches the rest of the stack): each
  repository function does `fetch(\`${SUPABASE_URL}/rest/v1/<table>?...\`, { headers: { apikey, Authorization } })`.
- **SQL driver** (`npm i postgres`): `sql\`select … from users where id = ${id}\``.
  Needs disk for the install.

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

The sweep at `POST /api/detect` runs the full ingest → detect → analyze → alert
pipeline for every connected store, guarded by `Authorization: Bearer $CRON_SECRET`.

```bash
node scripts/gen-secret.mjs        # use for CRON_SECRET too
```

- **Vercel** — `vercel.json` already declares a cron hitting `/api/detect` every
  15 minutes. Set `CRON_SECRET` in the project; Vercel automatically sends it as
  the `Authorization: Bearer` header on cron invocations.
- **Anywhere else** — point any scheduler at the endpoint:

  ```bash
  curl -X POST "$APP_URL/api/detect" -H "Authorization: Bearer $CRON_SECRET"
  ```

If `CRON_SECRET` is unset the endpoint runs unauthenticated — set it in
production.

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
