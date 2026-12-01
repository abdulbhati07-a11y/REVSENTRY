<div align="center">

# REVSENTRY

### Never miss a drop.

A Shopify revenue intelligence project combining an interactive dashboard, daily store analysis, and a cinematic web experience.

[Explore the code](https://github.com/abdulbhati07-a11y/REVSENTRY) · [Connection guide](CONNECTIONS.md) · [Deployment guide](DEPLOYMENT.md)

![REVSENTRY](app/opengraph-image.png)

</div>

## About the project

REVSENTRY brings store performance, unusual changes, and suggested investigation steps into one interface. It combines Shopify order and refund data with optional Google Analytics 4 purchase-conversion metrics and Meta Ads spending data.

The project is also a practical exploration of full-stack web development: building responsive interfaces, working with 3D graphics and animation, designing server APIs, managing authentication and persistence, integrating external services, and implementing subscription billing with **Paddle**.

Built by **Muhammad Abdullah Bhatti**.

## Highlights

- **Cinematic landing experience:** a 3D product scene, scroll-driven storytelling, animated typography, and a coordinated visual system.
- **Interactive Platform preview:** explore Overview, Revenue, Conversion, Refunds, and Alerts with sample data, chart inspection, and keyboard controls.
- **Store dashboard:** calendar-based summaries, source-specific chart views, recent activity, and synchronization information.
- **Shopify integration:** read-only OAuth, expiring offline tokens, token refresh, paginated order ingestion, and webhook handling.
- **Daily analysis:** compare completed reporting days against a preceding baseline, using the store's reporting timezone.
- **GA4 integration:** daily sessions and purchase key-event session conversion rates.
- **Meta Ads integration:** daily account-level spending with timezone and currency checks.
- **Investigation suggestions:** optional Anthropic-powered explanations, with clearly labeled rule-based observations as the fallback.
- **Paddle subscription billing:** localized price previews, monthly/yearly billing choices, checkout overlays, signed webhooks, and a customer portal connection.
- **Notifications:** plan-based email, Slack, and SMS delivery adapters.
- **Account controls:** alert recipients, detection thresholds, subscription information, and session management.

## Technology stack

| Area | Technologies |
| --- | --- |
| Application | Next.js 14 App Router, React 18, TypeScript |
| Styling | Tailwind CSS, CSS variables, reusable interface components |
| 3D graphics | Three.js, React Three Fiber, React Three Drei |
| Motion | GSAP, ScrollTrigger, Lenis |
| Icons | Lucide React |
| Server | Next.js route handlers, Fetch API, Node.js crypto |
| Production persistence | Supabase / PostgreSQL through PostgREST |
| Authentication | Salted scrypt password hashes and HMAC-signed HTTP-only session cookies |
| Payments and subscriptions | **Paddle Billing** |
| Store data | Shopify OAuth, Admin API, webhooks |
| Additional analytics | Google Analytics 4 and Meta Marketing API |
| Optional AI | Anthropic Messages API |
| Notifications | Resend, Slack incoming webhooks, Twilio |
| Testing | Vitest, TypeScript, ESLint |
| Deployment configuration | Vercel and authenticated scheduled detection |

## Product experience

### Marketing website

The public website introduces the product through a 3D laptop scene, interactive dashboard preview, animated sections, product explanations, pricing, and founder information. Shared navigation, typography, motion components, and glass-panel treatments connect the pages visually.

### Application dashboard

The application reads the signed-in account's stored metrics and refreshes its display every 30 seconds. It presents net order value, eligible paid orders, GA4 purchase rate, net value per order, and configured Meta spending data. Chart views distinguish the underlying metric being displayed.

The public Platform preview is an illustrative product tour. Connected account dashboards use their own stored readings.

### Paddle billing

**Paddle is the project's primary payment and subscription platform and merchant of record.**

The billing implementation includes:

- Paddle.js checkout overlays from the pricing page.
- Monthly and annual price IDs for self-service plans.
- Price previews obtained through Paddle.
- Account identity passed as checkout custom data to associate subscription events with the correct user.
- Signature verification before processing billing webhooks.
- Entitlement checks based on plan and subscription status.
- Customer portal access through the configured Paddle API.

The catalog setup script defines a seven-day trial for newly created prices. Configure the catalog and notification destination as described in [DEPLOYMENT.md](DEPLOYMENT.md).

## Data flow

```mermaid
flowchart TD
    A[Shopify OAuth connection] --> B[Order and refund reconciliation]
    C[Shopify webhooks] --> B
    D[Authenticated scheduled sweep] --> B
    B --> E[Daily metrics in the store timezone]
    F[GA4 sessions and purchase rate] --> E
    G[Meta Ads spending] --> E
    E --> H[Supabase / PostgreSQL]
    H --> I[Dashboard API]
    I --> J[Account dashboard]
    H --> K[Completed-day detection]
    K --> L[Investigation suggestion]
    L --> M[Plan-based notification delivery]
    N[Paddle checkout and webhooks] --> O[Subscription entitlements]
    O --> K
```

Shopify events and the scheduled sweep initiate reconciliation. The default Vercel schedule runs daily at **06:00 UTC**. The dashboard's 30-second polling interval refreshes stored readings independently of the ingestion schedule.

## Metric definitions

REVSENTRY keeps reporting units and calendar boundaries explicit:

| Metric | Definition |
| --- | --- |
| Net order value | Eligible paid/refunded order totals on order creation dates, including tax and shipping, minus successful monetary refunds on refund dates |
| Paid orders | Eligible orders in paid, partially refunded, or refunded financial states; excludes test and cancelled orders |
| GA4 purchase rate | Percentage of GA4 sessions containing the registered `purchase` key event |
| Meta Ads spend | Daily spending reported by the mapped Meta ad account |
| Daily baseline | Up to seven preceding daily observations used to compare a completed reporting day |

Detection excludes today's unfinished reporting day. Successful reconciliations preserve zero-order days, and currency/timezone checks keep the reporting sources aligned. Net order value is its own defined operational metric; use the detailed accounting definitions in [CONNECTIONS.md](CONNECTIONS.md) when reconciling reports.

## Run locally

### Prerequisites

- Node.js and npm compatible with Next.js 14.
- Git.
- Provider accounts and credentials for the integrations you want to enable.

### 1. Clone and install

```bash
git clone https://github.com/abdulbhati07-a11y/REVSENTRY.git
cd REVSENTRY
npm ci
```

### 2. Create the environment file

PowerShell:

```powershell
Copy-Item .env.example .env.local
```

macOS / Linux:

```bash
cp .env.example .env.local
```

Generate a session secret and put the result in `SESSION_SECRET`:

```bash
npm run gen-secret
```

Set `APP_URL=http://localhost:3000` for the local website. For end-to-end Shopify webhook testing, use a public HTTPS origin and configure the matching callback URL.

### 3. Start development

```bash
npm run dev
```

Open [localhost:3000](http://localhost:3000).

Local development supports a JSON persistence backend when the Supabase credentials are omitted. Configure Supabase and apply [schema.sql](schema.sql) when using the PostgreSQL backend. The production configuration requires Supabase.

## Environment configuration

Use [.env.example](.env.example) as the complete template. Set secrets in `.env.local` or the hosting platform's server environment.

| Integration | Variables |
| --- | --- |
| Application | `APP_URL`, `SESSION_SECRET` |
| Database | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` |
| Shopify | `SHOPIFY_API_KEY`, `SHOPIFY_API_SECRET`, `SHOPIFY_SCOPES`, optional `SHOPIFY_API_VERSION` |
| Paddle | `PADDLE_ENVIRONMENT`, `PADDLE_CLIENT_TOKEN`, `PADDLE_API_KEY`, `PADDLE_WEBHOOK_SECRET`, monthly/annual plan price IDs |
| GA4 | `GA4_SERVICE_ACCOUNT_EMAIL`, `GA4_SERVICE_ACCOUNT_PRIVATE_KEY` |
| Meta Ads | `META_ACCESS_TOKEN`, optional `META_API_VERSION` |
| Provider mapping | `STORE_ANALYTICS_CONFIG` |
| AI suggestions | `ANTHROPIC_API_KEY`, optional `ANTHROPIC_MODEL` |
| Email | `RESEND_API_KEY`, `ALERT_FROM_EMAIL` |
| Slack | `SLACK_WEBHOOK_URL` |
| SMS | `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER` |
| Scheduled detection | `CRON_SECRET` |

Map provider accounts to the exact Shopify domain:

```json
{
  "your-store.myshopify.com": {
    "ga4PropertyId": "123456789",
    "metaAdAccountId": "act_123456789"
  }
}
```

Store that JSON object in `STORE_ANALYTICS_CONFIG`. The mapping is configured server-side. Detailed service-account permissions, purchase-event setup, account alignment, and verification steps are in [CONNECTIONS.md](CONNECTIONS.md).

Production builds validate the session secret, Supabase configuration, and required Paddle billing settings. Configure these before running `npm run build`.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Create an optimized production build |
| `npm start` | Serve the production build |
| `npm run typecheck` | Check TypeScript types |
| `npm run lint` | Run Next.js ESLint checks |
| `npm test` | Run the automated test suite |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run test:coverage` | Generate server-layer coverage reports |
| `npm run gen-secret` | Generate a random secret |
| `node scripts/paddle-setup.mjs` | Create/reuse Paddle products and prices using a server-side API key |

## Project structure

```text
app/
  api/                  Authentication, Shopify, dashboard, billing and alert routes
  app/                  Product dashboard
  account/              Account settings and billing access
  alerts/               Alert history
  pricing/              Pricing page
  ...                   Marketing, authentication and policy pages
components/
  3d/                   Three.js product scene and camera components
  auth/                 Authentication form and shared session state
  dashboard/            Metrics, charts, activity and insight components
  motion/               Reusable motion and scroll treatments
  pricing/              Paddle pricing and checkout interface
  sections/             Landing-page sections
  ui/                   Navigation and shared interface primitives
hooks/                  Responsive, motion and interaction hooks
lib/
  server/               Auth, persistence, ingestion, detection and provider adapters
  ...                   Branding, SEO, navigation and client utilities
public/                 Public assets
brand/                  Brand assets
scripts/                Setup utilities
tests/                  Automated server and route tests
schema.sql              Database schema and additive migrations
CONNECTIONS.md          Provider connection and verification guide
DEPLOYMENT.md           Hosting and deployment runbook
```

## Quality and verification

The automated suite covers authentication, tenant isolation, API security, webhook signatures, Shopify token refresh and pagination, persistence mapping, subscription entitlements, billing events, daily detection, monetary reconciliation, provider ingestion, and analysis-source labeling.

Run the standard checks with:

```bash
npm test
npm run typecheck
npm run lint
```

Run `npm run build` with the production environment configured to verify the application build. Tests use isolated data and mocked external services.

## Deployment

1. Provision Supabase and apply [schema.sql](schema.sql).
2. Configure the application, database, and Paddle environment variables on the host.
3. Configure the Shopify callback and billing webhook destinations for the deployed origin.
4. Add the provider credentials and store mappings you want to use.
5. Configure `CRON_SECRET` and the scheduled sweep.
6. Build and deploy the Next.js application.
7. Connect the store and verify the sync timestamp, reporting data, and selected notification channels.

Use [DEPLOYMENT.md](DEPLOYMENT.md) for provisioning and Paddle setup, and [CONNECTIONS.md](CONNECTIONS.md) for provider-specific instructions and report verification.

## Development focus

Building REVSENTRY is helping me strengthen my web development experience through a complete product workflow:

- Translating a product idea into a consistent interface.
- Building responsive layouts and accessible interactions.
- Combining React interfaces with 3D graphics and animation.
- Designing APIs and integrating external platforms.
- Managing authentication, persistence, and account-specific data.
- Working with **Paddle payment and subscription flows**.
- Testing business logic and preparing an application for deployment.

## Author

**Muhammad Abdullah Bhatti**

[GitHub profile](https://github.com/abdulbhati07-a11y) · [Project repository](https://github.com/abdulbhati07-a11y/REVSENTRY)

Feedback on the interface, developer experience, and product workflow is welcome through the repository's discussions and issues where enabled.

## License

Original source code is released under the [MIT License](LICENSE). Third-party dependencies, assets, and provider trademarks retain their respective licenses and ownership. Using the source does not grant access to connected Shopify stores, billing accounts, or other provider services; configure your own authorized integrations.
