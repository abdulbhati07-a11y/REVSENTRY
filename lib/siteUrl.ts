/**
 * The public origin, used to build the absolute URLs that the crawler-facing
 * files (app/sitemap.ts, app/robots.ts) have to emit — a sitemap entry must be
 * an absolute URL, so something has to name the domain.
 *
 * `APP_URL` is the variable the Shopify OAuth redirect and the Paddle success
 * URL are already built from, which means it is required to hold the real
 * public origin in production. Reusing it keeps this from becoming a second
 * place that has to be kept in step.
 *
 * Read from process.env directly rather than through lib/server/env.ts: that
 * module runs the production config guards (session secret, persistence,
 * Paddle catalog) at import time, and a crawler file must not be able to fail
 * a build over billing configuration it has nothing to do with.
 *
 * The fallback order is deliberate, and localhost is not in it. If `APP_URL`
 * is ever unset on a deployment, a sitemap full of `http://localhost:3000`
 * entries would be published and handed to Google; naming a real domain fails
 * safe instead. Vercel's own production-domain variable covers the deploy
 * target this app actually uses, and the canonical domain is the last resort.
 * Locally this simply points at the deployed site, which is where these pages
 * canonically live anyway.
 */
const vercelDomain = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const SITE_URL = (
  process.env.APP_URL ??
  (vercelDomain ? `https://${vercelDomain}` : undefined) ??
  'https://revsentry.org'
).replace(/\/+$/, '');
