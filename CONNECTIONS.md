# Connect REVSENTRY to a real store

Apply the database migration and deploy the changed code before reconnecting a
production store. Credentials belong in `.env.local` locally and the deployment
host's server environment in production, never `NEXT_PUBLIC_*` or Git.

## 1. Database

Run the updated `schema.sql` in Supabase SQL Editor before deploying. Its
repeatable, additive migration adds currency, timezone, sync timestamp/error,
GA4 conversion rate, and analysis-source columns. It preserves existing rows.
The first successful sync reconciles the most recent 45 days using the new
rules. Older legacy metrics are not comparable until separately rebuilt.

## 2. Shopify

1. Set the Shopify app's allowed redirect URL to
   `https://YOUR-DOMAIN/api/shopify/callback`. The origin must exactly match
   `APP_URL`. Webhook testing requires a public HTTPS URL, not localhost.
2. Configure `SHOPIFY_API_KEY`, `SHOPIFY_API_SECRET`, `APP_URL`, and
   `SHOPIFY_SCOPES=read_orders`. Keep the existing session, Supabase and billing
   configuration. `SHOPIFY_API_VERSION` defaults to `2026-07`.
3. Restart/redeploy after changing environment variables.
4. Sign in to the REVSENTRY account that owns the saved store. Open `/app`,
   choose **Reconnect Shopify**, and complete consent. New stores use
   **Connect Shopify**. Do not paste a permanent token into the database.
5. OAuth requests `expiring: 1`; the callback stores the access token, refresh
   token and expiry. The API wrapper refreshes expiring access automatically.
6. Confirm **Last successful sync** appears. A successfully synchronized empty
   store shows zero order value; failure shows a sync error, not healthy status.
7. Verify subscriptions for `orders/create`, `orders/updated`, `refunds/create`,
   and `app/uninstalled`, addressed to
   `https://YOUR-DOMAIN/api/shopify/webhooks`. OAuth attempts registration; check
   server logs for refusals. Protected customer data approval can be required.

Default Shopify order access covers the last 60 days. Recent refunds against
older orders may be absent without approved `read_all_orders` access. If approved,
add that scope and reauthorize. This repository uses REST Admin API; a new public
Shopify app submission requires migrating to GraphQL separately.

References: [Offline tokens](https://shopify.dev/docs/apps/build/authentication-authorization/access-tokens/offline-access-tokens),
[Order access and public-app requirements](https://shopify.dev/docs/api/admin-rest/2026-07/resources/order).

## 3. GA4

1. Tag the real storefront with the intended GA4 property. Verify `purchase`
   events and register `purchase` as a **key event**.
2. Enable **Google Analytics Data API** and **Google Analytics Admin API** in
   Google Cloud. Create a service account and obtain its JSON key. Grant the
   service account's `client_email` Viewer access to the GA4 property.
3. Set `GA4_SERVICE_ACCOUNT_EMAIL` to `client_email` and
   `GA4_SERVICE_ACCOUNT_PRIVATE_KEY` to `private_key`. Both real newlines and
   literal `\n` escapes in the PEM are supported. Keep the JSON key out of Git.
4. Use the numeric GA4 **Property ID**, not the `G-...` measurement ID.
5. GA4 and Shopify must use the same reporting timezone.
6. Add the property ID to `STORE_ANALYTICS_CONFIG` below.

The app requests daily `sessions` and `sessionKeyEventRate:purchase`. Conversion
means GA4 sessions containing the purchase key event, not Shopify orders divided
by GA4 sessions. A zero-session day has no conversion rate. Missing configuration
stays unavailable; authentication errors, sampling, thresholding, and malformed
reports stop reconciliation rather than creating false zero readings.

GA4 processing, consent and ad blocking affect coverage; completed-day reports
can still be revised. This is daily reported analytics, not instant checkout
failure detection.

References: [Service account setup](https://developers.google.com/analytics/devguides/reporting/data/v1/quickstart-client-libraries),
[Metrics and key-event rates](https://developers.google.com/analytics/devguides/reporting/data/v1/api-schema).

## 4. Meta Ads

1. Use a Meta developer app and a system-user/user access token with `ads_read`
   and access to the real ad account. Obtain the access level/app review needed
   for the accounts your app serves.
2. Set `META_ACCESS_TOKEN`. This integration does not implement merchant-facing
   Meta OAuth or token renewal: monitor expiration and replace expired/revoked
   tokens in the server environment.
3. Use the ad account ID prefixed with `act_` in the mapping below.
4. Meta reporting timezone and currency must match Shopify. Mismatches stop
   reconciliation; the app does not guess exchange rates or shift daily totals.
   If an account cannot be aligned, omit its mapping until it can be supported.
5. `META_API_VERSION=v25.0` is the default. Insights read daily account-level
   spend, not combined spending across other advertising networks.

Reference: [Meta Insights API](https://developers.facebook.com/docs/marketing-api/insights).

## 5. Map accounts to stores

Set `STORE_ANALYTICS_CONFIG` to one JSON object:

```json
{"your-store.myshopify.com":{"ga4PropertyId":"123456789","metaAdAccountId":"act_123456789"}}
```

Use the exact lowercase Shopify domain. Add other store keys only when authorized
for those provider accounts. The map is managed server-side so a merchant cannot
submit another merchant's property ID. Either provider can be omitted. Omitted
providers remain unavailable; a configured provider error pauses reconciliation
and new alerts until a successful sync. Restart/redeploy after changing the map,
then reconnect Shopify for an initial backfill or run the protected sweep.

## 6. Scheduling and alerts

- Generate `CRON_SECRET` with `node scripts/gen-secret.mjs` and configure it on
  the host. The checked-in Vercel schedule calls `/api/detect` daily at 06:00 UTC.
  Confirm Cron is enabled on the deployment. Shopify webhooks also trigger sync.
- Both entry points currently call providers synchronously; high-volume stores
  need queued ingestion to avoid request deadlines. The dashboard polls stored
  data every 30 seconds; polling does not itself fetch Shopify.
- To run a manual sweep from PowerShell with the shell environment populated:

  ```powershell
  Invoke-RestMethod -Method Post -Uri "$env:APP_URL/api/detect" -Headers @{ Authorization = "Bearer $env:CRON_SECRET" }
  ```

  `.env.local` is loaded by Next.js, not automatically by PowerShell. Populate
  the shell variables separately. A sweep can send real alerts; use a test store
  and recipients when verifying delivery.
- Detection and alerts require a plan and subscription status `active` or
  `trialing`. Ingestion remains free. Email requires `RESEND_API_KEY` and
  `ALERT_FROM_EMAIL` on a domain verified in Resend.
- Optional `ANTHROPIC_API_KEY` and an accessible `ANTHROPIC_MODEL` enable AI
  investigation suggestions. Without a key, or after an AI failure, the app
  labels rule-based observations. Neither path supplies a calibrated causal
  confidence percentage, confirms a cause, or marks a problem resolved.

## Calculation definitions and limitations

- Dates use Shopify's timezone. Today is excluded from detection. The baseline
  uses up to seven preceding daily observations, with a minimum of three total
  complete observations. Fresh production detection also requires yesterday.
- Zero-order days are persisted only after successful full reconciliation.
  Failed pages/provider errors never create zero revenue or fresh alerts.
- **Net order value** is eligible paid/refunded order totals on creation dates,
  including tax/shipping, minus successful refunds on refund dates. It is not
  Shopify net sales, a bank ledger or cash flow. Test/cancelled, pending,
  authorized, voided and partially-paid orders are excluded. Later cancellation
  can restate the original date; refunds on excluded cancelled orders are also
  excluded. Shop-money amounts are preferred; mixed currencies are rejected.
- Thirty-day tiles use calendar windows, not thirty nonempty rows. Thirty-day
  deltas require both full periods and stay unavailable during initial backfill.
  GA4 purchase-rate deltas compare the latest two completed daily readings.
- Daily refund-event/order ratio is not a cohort refund probability. Refund
  amounts are stored separately; inspect Shopify for product-level causes.

Before accepting customers, reconcile completed-day totals with Shopify, verify
a GA4 purchase day and Meta spend day, check a failed-token case, and confirm a
test alert reaches its recipient. Passing automated mocks does not establish
that real credentials, permissions, provider tracking or delivery are working.
