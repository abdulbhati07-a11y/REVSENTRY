/**
 * Shared SEO facts and the structured-data builders that describe the product.
 *
 * Two jobs live here:
 *
 *   • One place for the strings that appear on more than one page. The root
 *     layout's title and description are the fallback for every route, and the
 *     same description is the `description` in the Organization and
 *     SoftwareApplication markup — if those drifted apart, Google would be
 *     reading two different claims about the same company.
 *
 *   • The JSON-LD graphs. They are built from `lib/constants.ts` and
 *     `lib/legal.ts` rather than typed in fresh, so the markup says exactly
 *     what the site already says and changes when the site changes.
 *
 * What is deliberately *not* here: prices. `app/pricing/page.tsx` refuses to
 * render a figure until Paddle answers, because Paddle is the merchant of
 * record and the number it charges is the only true one. A price baked into
 * structured data would be the hardcoded string the rest of that page exists
 * to avoid, and would silently go stale on the next repricing. So the
 * SoftwareApplication node carries no `offers`. Add one only when it can be
 * generated from the same live source the page uses.
 *
 * Also absent: `BreadcrumbList`. There is no visible breadcrumb trail on any
 * page, and Google's guidance is that breadcrumb markup should describe one
 * that is actually on the page. It can be added if a trail is ever drawn.
 */
import { SITE_URL } from '@/lib/siteUrl';
import { BRAND, FOUNDER, SOCIAL_LINKS } from '@/lib/constants';
import { LEGAL } from '@/lib/legal';

export const SITE_NAME = BRAND.name;

export const SITE_TITLE = `${BRAND.name} — Never Miss a Drop`;

/** The root layout's description, and the company description in JSON-LD. */
export const SITE_DESCRIPTION =
  'REVSENTRY watches your Shopify revenue, conversion, refunds and ad spend around the clock — detecting drops the moment they start and explaining the likely cause before they cost real money.';

/** The public source repository, reused as `sameAs` on the Organization node. */
const GITHUB_URL =
  SOCIAL_LINKS.find((link) => link.label === 'GITHUB')?.href ?? undefined;

/**
 * `alternates.canonical` for one path, resolved against `metadataBase`.
 *
 * Set this on every indexable page individually. It is deliberately *not* in
 * the root layout: metadata is inherited, so a canonical declared there would
 * be handed to every route that did not override it, and the whole site would
 * point its canonical at the homepage.
 *
 *   export const metadata = { title: '…', ...canonical('/about') };
 */
export function canonical(path: string) {
  return { alternates: { canonical: path } } as const;
}

/** The stable `@id`s the nodes below cross-reference. */
const ORG_ID = `${SITE_URL}/#organization`;
const SITE_ID = `${SITE_URL}/#website`;
const APP_ID = `${SITE_URL}/#software`;

/**
 * Who runs the site. `logo` is what Google reads for the brand image beside a
 * result — it should be square and comfortably over the 112px minimum, which
 * public/logo.png (512×512) is.
 */
export function organizationSchema() {
  return {
    '@type': 'Organization',
    '@id': ORG_ID,
    name: SITE_NAME,
    url: SITE_URL,
    logo: {
      '@type': 'ImageObject',
      url: `${SITE_URL}/logo.png`,
      width: 512,
      height: 512,
    },
    description: SITE_DESCRIPTION,
    founder: { '@type': 'Person', name: FOUNDER.name },
    ...(GITHUB_URL ? { sameAs: [GITHUB_URL] } : {}),
    contactPoint: [
      {
        '@type': 'ContactPoint',
        contactType: 'customer support',
        email: LEGAL.contactEmail,
        url: `${SITE_URL}/about`,
        availableLanguage: ['en'],
      },
    ],
  };
}

/** The site itself, so search engines can attribute the name to the domain. */
export function websiteSchema() {
  return {
    '@type': 'WebSite',
    '@id': SITE_ID,
    url: SITE_URL,
    name: SITE_NAME,
    description: SITE_DESCRIPTION,
    inLanguage: 'en',
    publisher: { '@id': ORG_ID },
  };
}

/**
 * The product. `featureList` is worded from the claims already published on
 * /how-it-works and the plan table — nothing here is asserted for the first
 * time in markup.
 */
export function softwareApplicationSchema() {
  return {
    '@type': 'SoftwareApplication',
    '@id': APP_ID,
    name: SITE_NAME,
    url: SITE_URL,
    description: SITE_DESCRIPTION,
    applicationCategory: 'BusinessApplication',
    applicationSubCategory: 'Ecommerce analytics',
    operatingSystem: 'Web',
    publisher: { '@id': ORG_ID },
    featureList: [
      'One-click read-only Shopify connection',
      'Always-on monitoring of revenue, conversion, refunds and ad spend',
      'Drop detection against a learned daily baseline',
      'AI cause analysis with a confidence score',
      'Alerts by Slack, email and SMS',
    ],
  };
}

/**
 * Every node for the public site, as one `@graph`.
 *
 * Emitted once in the root layout rather than per page: the nodes describe the
 * company and the product, which are the same on every route, and repeating
 * them per page would only give Google three copies to reconcile. Page-specific
 * markup (an FAQ block, an offer) belongs on the page that actually holds that
 * content.
 */
export function siteGraph() {
  return {
    '@context': 'https://schema.org',
    '@graph': [organizationSchema(), websiteSchema(), softwareApplicationSchema()],
  };
}
