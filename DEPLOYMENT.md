# REVSENTRY — Production Deployment

For corrected daily metrics, GA4 + Meta setup, the additive schema migration,
and reconnection verification, follow [CONNECTIONS.md](CONNECTIONS.md).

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
   `users`, `stores`, `metric_points`, `alerts` and `rate_limits` tables, plus
   the `bump_rate_limit` function the auth rate limiter calls.
3. Grab credentials from **Project Settings** → **API** → `Project URL` +
   `service_role` key → set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
4. Keep the `service_role` key server-side only — never `NEXT_PUBLIC_*`. It
   bypasses RLS, so leave **RLS enabled with no policies** on all five tables:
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
   Scopes default to `read_orders` (`SHOPIFY_SCOPES`) — order and refund
   ingestion is the only Admin API call this app makes. Request no more than
   that: Shopify's app review rejects a scope the app cannot justify, and every
   extra scope is one more thing the merchant has to approve.
4. **Webhooks register themselves.** On a successful OAuth install the callback
   calls `registerWebhooks()` (`lib/server/shopify.ts`), subscribing
   `orders/create`, `orders/updated`, `refunds/create`, and `app/uninstalled`
   to `{APP_URL}/api/shopify/webhooks`. No manual webhook setup required; the
   endpoint verifies each delivery's HMAC before running the pipeline.
5. **Uninstall disconnects the store.** `app/uninstalled` is handled separately
   from the order webhooks: the route clears the store's access token and returns
   without running the pipeline. The row and its metric history are kept, so a
   merchant who reinstalls picks up where they left off. Nothing else needs to
   change — every surface derives "connected" from whether a token is present
   (`/api/account`, `/api/alerts`, `/api/auth/me`), and `runPipeline` gates
   ingestion on it, so a revoked token both stops all Admin API calls and flips
   the dashboard to "Not connected". Without this, a merchant who removed the app
   would keep being swept daily against a dead token.
6. **Tokens expire, and the app renews them itself.** Shopify retired non-expiring
   offline access tokens; the Admin API now answers every call made with one
   `403 Non-expiring access tokens are no longer accepted`. The install therefore
   asks for an **expiring** token (`expiring: 1` in the exchange) and stores the
   `refresh_token` and expiry alongside it — `stores.refresh_token` and
   `stores.token_expires_at`, added by `schema.sql`.

   The access token lasts about an hour and the refresh token 90 days. Renewal is
   centralised in `adminRest` (`lib/server/shopify.ts`), which every Admin API
   call goes through: it refreshes five minutes ahead of expiry, and retries once
   on a `401` in case the token was revoked early. Refreshing **rotates** the
   refresh token, so the new pair is always written back before the call
   proceeds — a refresh token that is used without being stored is a store that
   stops working an hour later.

   Two consequences worth knowing:

   - **A store connected before this change cannot be repaired, only
     reconnected.** Its permanent token has no refresh token to renew with, so
     it returns `403` forever. Nothing upgrades it in place — the merchant has to
     run **Connect Shopify** again, which issues a fresh expiring pair over the
     same row and keeps the metric history.
   - **After 90 days of inactivity the refresh token lapses** and the store needs
     reconnecting too. The daily sweep keeps it warm, so this only bites a store
     whose owner row is skipped *and* whose sweep is not running at all.

   A failed ingestion is reported, not swallowed: `runPipeline` catches the error
   so detection still runs on data already stored, but returns it as
   `ingestError`, which the sweep prints per store. Without it a refused token
   looks exactly like a store with no orders — the failure mode that let this go
   unnoticed.
7. **API version.** `SHOPIFY_API_VERSION` defaults to a current stable release
   (`lib/server/env.ts`). Shopify ships a new stable version each quarter
   (Jan/Apr/Jul/Oct) and supports each for at least 12 months, so the default
   wants revisiting roughly once a year. A retired version does not error — calls
   **fall forward** to the oldest version Shopify still serves — so an outdated
   pin degrades quietly rather than loudly. Set it explicitly only to hold a
   version deliberately.

Install flow for a merchant: sign in → `/app` → **Connect Shopify** → enter
`store.myshopify.com` → consent → redirected back with data ingested.

---

## 4. Billing (Paddle)

Paddle is the live billing path. `lib/server/env.ts` refuses to build production
without the variables below, because every Paddle misconfiguration fails
*quietly* — an inert Subscribe button, a live customer shown a test checkout, or
a charge with no access granted. This section is what the startup error points at.

1. **Create the catalog** against the sandbox:

   ```bash
   PADDLE_API_KEY=pdl_sdbx_apikey_xxx node scripts/paddle-setup.mjs
   ```

   The script picks its API host from the key prefix, so a `pdl_live_` key can
   never be run against sandbox or vice versa. Paste the printed IDs into
   `PADDLE_PRICE_STARTER` / `_GROWTH` (and `_SCALE`, optional — that tier is sold
   by demo and has no checkout) plus each `_ANNUAL` counterpart.

2. **Set `PADDLE_ENVIRONMENT`** to exactly `sandbox` or `live`. Any other value —
   `production`, `Sandbox`, `test`, `staging` — is rejected rather than guessed,
   since guessing is what puts real money through a test account.

3. **Set `PADDLE_CLIENT_TOKEN`** (`test_…` / `live_…`) from
   **Paddle > Developer tools > Authentication**. It is public by design:
   Paddle.js holds it in the browser. The API key is not interchangeable with it
   and never reaches the client.

4. **Create the notification destination** at
   **Paddle > Developer tools > Notifications → New destination**:

   - URL: `{APP_URL}/api/paddle/webhook`
   - Events: `transaction.completed`, `subscription.created`,
     `subscription.updated`, `subscription.canceled`

   Copy its secret (`pdl_ntfset_…`) into `PADDLE_WEBHOOK_SECRET`. It is
   **per-destination** — sandbox and live get separate destinations and separate
   secrets, never a shared one. The route verifies the `ts=…;h1=…` signature over
   the raw body before applying anything, so this secret is also what makes the
   public endpoint safe.

5. **Set the default payment link** — dashboard-only, so it cannot be scripted:
   **Paddle > Checkout > Checkout settings**. On sandbox `localhost` is fine; on
   live it must be a real, approved domain or checkouts fail.

Checkout opens as an overlay on `/pricing` and redirects to `/welcome` on
success. Subscription state is applied by the webhook; access is granted by
`hasPaidAccess` in `lib/server/entitlements.ts`, which requires status `active`
or `trialing` (`past_due` is deliberately *not* entitled — see that file).
Cancellations scheduled for the end of the paid period keep status `active`, so
the customer retains access for exactly the period they paid for.

`STRIPE_*` variables and `/api/stripe/webhook` still exist and still work, but
Stripe cannot onboard Pakistan-based sellers, which is why Paddle is the live
path. The Stripe checkout uses a 14-day trial where Paddle uses 7 — if Stripe is
fully retired, remove both the variables and `lib/server/stripe.ts`.

---

## 5. Scheduled detection

The sweep is served at `/api/detect` on **both verbs**, backed by a single
implementation (`runSweep` in `app/api/detect/route.ts`) so the two cannot drift
apart. It runs the full ingest → detect → analyze → alert pipeline for every
connected store, guarded by `Authorization: Bearer $CRON_SECRET`. `POST` is the
verb for custom schedulers; **Vercel Cron calls `GET`**, which is why both exist.

**Detection is the paid product, so the sweep is gated on entitlement.** Inside
`runPipeline`, ingestion runs for every connected store — that is what keeps the
dashboard (a surface that stays free) showing real numbers — while detection,
analysis and delivery run only when `hasPaidAccess` is true for the store's owner
(`lib/server/entitlements.ts`: status `active` or `trialing`). A store whose owner
is unentitled, or whose owner row cannot be resolved at all, is reported in the
sweep JSON with `skipped: "not-entitled"` rather than the misleading
`signals: 0` a silently-skipped store would otherwise produce. The same gate
applies to the Shopify webhooks, since they call the same `runPipeline`. Alert
history is withheld from an unentitled account by `/api/alerts`, and `/alerts`
says monitoring is paused rather than rendering an empty log.

```bash
node scripts/gen-secret.mjs        # use for CRON_SECRET too
```

- **Vercel Cron — the default.** The `crons` block in `vercel.json` runs the
  sweep once daily (`0 6 * * *`, 06:00 UTC). Nothing else needs configuring: with
  `CRON_SECRET` set on the project, Vercel attaches `Authorization: Bearer
  $CRON_SECRET` to the request itself, so no credential is stored in the cron
  config. On Hobby the invocation lands anywhere inside the 06:00–06:59 UTC hour
  (Hobby scheduling precision is ±59 minutes), so the sweep runs every morning
  but not at a fixed minute. The daily cadence matches the data model, which
  records one row per store per day — `metric_points` is keyed on
  `(store_id, date)`.
- **Housekeeping.** Every run also deletes `rate_limits` windows that closed more
  than a day ago (`RATE_LIMIT_RETENTION_MS` in `lib/server/rateLimit.ts`), since
  every login and signup attempt writes a row and nothing else clears them. It is
  best-effort and never affects the sweep result.
- **Delivery is best-effort.** Vercel does not retry a failed invocation, and a
  run can occasionally be missed or delivered twice. `runSweep` is designed to be
  safely re-runnable for exactly this reason — it reconciles from Shopify rather
  than incrementing counters, so a duplicate pass is harmless.
- **A sub-daily cadence** needs a different scheduler. Vercel Hobby permits cron
  jobs that run at most **once per day**; a more frequent entry in `vercel.json`
  ("Hobby accounts are limited to daily cron jobs") fails the deployment outright.
  Either upgrade the plan and tighten the schedule, or point an external
  scheduler at `POST /api/detect` (next bullet).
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
