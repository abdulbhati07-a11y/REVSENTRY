/**
 * REVSENTRY — central content + configuration.
 * A revenue watchdog for Shopify / e-commerce stores: it watches sales,
 * conversion, refunds and ad spend, detects drops the moment they start,
 * explains the likely cause, and alerts you before they cost real money.
 *
 * All copy lives here so the cinematic story stays consistent across the DOM
 * sections and the 3D screen texture.
 */

export const BRAND = {
  name: 'REVSENTRY',
  tagline: 'NEVER MISS A DROP.',
  label: 'REVENUE INTELLIGENCE FOR SHOPIFY',
  year: 2026,
} as const;

export const NAV_LINKS = [
  { label: 'PLATFORM', href: '/#system' },
  { label: 'HOW IT WORKS', href: '/how-it-works' },
  { label: 'PRICING', href: '/pricing' },
  { label: 'ABOUT', href: '/about' },
  { label: 'LOGIN', href: '/login' },
] as const;

/**
 * Real, working destinations for the footer CONNECT column.
 * Only links that actually resolve live here — no placeholder "#" anchors.
 *
 * CONTACT and SUPPORT point at the site's own pages rather than straight at the
 * mailbox. Both of those pages lead with the address anyway, but they also carry
 * what a bare `mailto:` cannot: what each channel is actually for, what to put
 * in a report, and the operator details the legal documents already publish. The
 * name stays as-is because lib/seo.ts reads the GITHUB entry out of this same
 * list for the Organization node's `sameAs`.
 */
export const SOCIAL_LINKS = [
  { label: 'GITHUB', href: 'https://github.com/abdulbhati07-a11y/REVSENTRY' },
  { label: 'CONTACT', href: '/contact' },
  { label: 'SUPPORT', href: '/support' },
] as const;

/** Founder / company details surfaced on /about. */
export const FOUNDER = {
  name: 'Muhammad Abdullah Bhatti',
  role: 'FOUNDER & ENGINEER',
  location: 'Pakistan · Building for stores worldwide',
  bio: [
    'Muhammad Abdullah Bhatti builds software for people who run stores — the operators who feel a bad day in revenue before any dashboard admits it.',
    'REVSENTRY came out of a simple frustration: analytics tools are excellent at showing you what already happened, and useless at telling you the moment something starts going wrong. A broken checkout, a paused ad set, a discount that quietly expired — each one costs real money for every hour it goes unnoticed.',
    'So he built the thing he wanted to exist: a watchdog that sits on top of Shopify, learns what a normal day looks like for your store, and tells you the instant it stops being normal — with the likely cause and the fix, not just a red arrow.',
  ],
  principles: [
    {
      title: 'ALERTS OVER DASHBOARDS',
      body: 'Nobody should have to remember to check a chart. The product reaches out to you, not the other way round.',
    },
    {
      title: 'EXPLAIN, DON’T JUST FLAG',
      body: 'A number turning red is not information. Every alert carries a likely cause, a confidence score, and a concrete next step.',
    },
    {
      title: 'PAY FOR ITSELF',
      body: 'One caught drop should cover the plan many times over. If it does not, the pricing is wrong.',
    },
    {
      title: 'RESPECT THE STORE',
      body: 'Read-only OAuth, no data resale, nothing written back to your storefront. Ever.',
    },
  ],
} as const;

/** Cinematic scene registry — drives the scroll-progress indicator. */
export const SCENES = [
  { id: 'hero', index: '01', name: 'REVSENTRY' },
  { id: 'signal', index: '02', name: 'THE SIGNAL' },
  { id: 'system', index: '03', name: 'THE DASHBOARD' },
  { id: 'detection', index: '04', name: 'DETECTION' },
  { id: 'intelligence', index: '05', name: 'THE CAUSE' },
  { id: 'float', index: '06', name: 'SPATIAL' },
  { id: 'automation', index: '07', name: 'ALERTS' },
  { id: 'reveal', index: '08', name: 'THE STORE' },
  { id: 'cta', index: '09', name: 'START' },
] as const;

/** Headline metrics shown on the dashboard + 3D screen. */
export const METRICS = [
  { key: 'revenue', label: 'REVENUE · 30D', value: '$148.2K', delta: '+6.4%', trend: 'up' as const },
  { key: 'orders', label: 'ORDERS', value: '1,714', delta: '+128', trend: 'up' as const },
  { key: 'conversion', label: 'CONVERSION', value: '3.1%', delta: '-0.4', trend: 'down' as const },
  { key: 'aov', label: 'AVG ORDER VALUE', value: '$86.40', delta: '+$2.10', trend: 'up' as const },
];

export const ACTIVITY = [
  { time: '09:42:07', tag: 'ALERT', text: 'Checkout conversion dropped -18% on mobile', tone: 'warn' as const },
  { time: '09:41:55', tag: 'AUTO', text: 'Slack alert sent to #store-ops', tone: 'ok' as const },
  { time: '09:41:12', tag: 'AI', text: 'Likely cause resolved — 87.2% confidence', tone: 'ok' as const },
  { time: '09:40:38', tag: 'SYNC', text: 'Shopify orders synced — 42 new', tone: 'ok' as const },
  { time: '09:39:50', tag: 'ALERT', text: 'Refund rate spike on "Aero Runner"', tone: 'warn' as const },
  { time: '09:38:21', tag: 'AUTO', text: 'Daily revenue digest emailed', tone: 'ok' as const },
];

export const SIGNAL = {
  headline: 'DROP DETECTED',
  metric: 'CHECKOUT CONVERSION',
  delta: '-18.2%',
  chain: ['TRAFFIC', 'PRODUCT PAGE', 'CHECKOUT', 'REVENUE'],
};

export const INSIGHT = {
  system: 'REVSENTRY AI',
  status: 'ANALYZING STORE',
  causeLabel: 'LIKELY CAUSE',
  cause: 'Mobile checkout conversion fell after the express shipping rate change on Aug 21.',
  confidenceLabel: 'CONFIDENCE',
  confidence: '87.2%',
  actionLabel: 'RECOMMENDED ACTION',
  action: 'Review express shipping pricing for mobile carts under $60.',
};

export const AUTOMATION_FLOW = [
  { key: 'signal', label: 'DETECT', meta: 'Drop captured live' },
  { key: 'analysis', label: 'ANALYZE', meta: 'Cause traced' },
  { key: 'decision', label: 'PRIORITIZE', meta: 'Revenue impact scored' },
  { key: 'automation', label: 'ALERT', meta: 'Slack + email sent' },
  { key: 'result', label: 'RECOVER', meta: 'Revenue protected' },
];

export const DASHBOARD_NAV = ['Overview', 'Revenue', 'Conversion', 'Refunds', 'Alerts'];

export const STATUS_LINE = [
  { label: 'STORE STATUS', value: 'HEALTHY' },
  { label: 'MONITORING', value: 'LIVE · 24/7' },
  { label: 'AI CONFIDENCE', value: '87.2%' },
  { label: 'ALERTS', value: 'ARMED' },
];

/** Pricing tiers — real, sellable plans for the pricing page. */
export const PRICING = [
  {
    name: 'STARTER',
    price: 4,
    tagline: 'For new & growing stores',
    highlight: false,
    features: [
      '1 Shopify store',
      'Revenue & conversion monitoring',
      'Daily drop detection',
      'Email alerts',
      '30-day history',
    ],
    cta: 'START FREE',
  },
  {
    name: 'GROWTH',
    price: 6,
    tagline: 'For scaling brands',
    highlight: true,
    features: [
      'Up to 3 stores',
      'Everything in Starter',
      'AI cause analysis',
      'Slack + email + SMS alerts',
      'Refund & ad-spend signals',
      '12-month history',
    ],
    cta: 'START FREE',
  },
  {
    name: 'SCALE',
    price: 99,
    tagline: 'For high-volume operations',
    highlight: false,
    features: [
      'Unlimited stores',
      'Everything in Growth',
      'Real-time monitoring',
      'Custom signal thresholds',
      'Team seats & roles',
      'Priority support',
    ],
    cta: 'BOOK A DEMO',
  },
] as const;

/** Landing "how it works" steps (same vibe, real product substance). */
export const HOW_IT_WORKS = [
  { step: '01', title: 'CONNECT', body: 'Link your Shopify store in one click. Read-only, secure OAuth — no code.' },
  { step: '02', title: 'WATCH', body: 'REVSENTRY monitors revenue, conversion, refunds and ad spend around the clock.' },
  { step: '03', title: 'KNOW', body: 'The moment a metric drops, you get an alert with the likely cause and a fix.' },
];

/** Device performance tiers — decides particle counts + fidelity. */
export const PERF = {
  particles: { high: 900, mid: 420, low: 160 },
  dpr: { high: 2, mid: 1.6, low: 1 },
} as const;
