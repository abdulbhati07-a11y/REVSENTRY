/**
 * Shopify OAuth + Admin API ingestion. Implemented with fetch + node:crypto
 * (no SDK). All functions assume `configured.shopify` is true; callers guard.
 */

import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from './env';
import { upsertMetrics } from './db';
import type { MetricPoint, Store } from './types';

/** Build the OAuth authorization URL to redirect a merchant to. */
export function buildInstallUrl(shop: string, state: string): string {
  const params = new URLSearchParams({
    client_id: env.shopify.apiKey!,
    scope: env.shopify.scopes,
    redirect_uri: `${env.appUrl}/api/shopify/callback`,
    state,
  });
  return `https://${shop}/admin/oauth/authorize?${params.toString()}`;
}

/** Normalize + validate a shop domain like `my-store.myshopify.com`. */
export function normalizeShop(input: string): string | null {
  const shop = input.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  return /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(shop) ? shop : null;
}

/** Verify the HMAC on an OAuth callback query string. */
export function verifyOAuthHmac(searchParams: URLSearchParams): boolean {
  const hmac = searchParams.get('hmac');
  if (!hmac) return false;
  const pairs: string[] = [];
  searchParams.forEach((value, key) => {
    if (key === 'hmac' || key === 'signature') return;
    pairs.push(`${key}=${value}`);
  });
  const message = pairs.sort().join('&');
  const digest = createHmac('sha256', env.shopify.apiSecret!).update(message).digest('hex');
  return safeEqualHex(digest, hmac);
}

/** Verify a webhook body against the X-Shopify-Hmac-Sha256 header (base64). */
export function verifyWebhookHmac(rawBody: string, headerHmac: string | null): boolean {
  if (!headerHmac) return false;
  const digest = createHmac('sha256', env.shopify.apiSecret!).update(rawBody, 'utf8').digest('base64');
  const a = Buffer.from(digest);
  const b = Buffer.from(headerHmac);
  return a.length === b.length && timingSafeEqual(a, b);
}

function safeEqualHex(a: string, b: string): boolean {
  const ba = Buffer.from(a, 'hex');
  const bb = Buffer.from(b, 'hex');
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

/** Exchange an OAuth code for a permanent offline access token. */
export async function exchangeToken(shop: string, code: string): Promise<string> {
  const res = await fetch(`https://${shop}/admin/oauth/access_token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id: env.shopify.apiKey,
      client_secret: env.shopify.apiSecret,
      code,
    }),
  });
  if (!res.ok) throw new Error(`Shopify token exchange failed: ${res.status}`);
  const json = (await res.json()) as { access_token: string };
  return json.access_token;
}

async function adminRest<T>(store: Store, path: string): Promise<T> {
  const res = await fetch(
    `https://${store.shopDomain}/admin/api/${env.shopify.apiVersion}/${path}`,
    { headers: { 'X-Shopify-Access-Token': store.accessToken!, 'Content-Type': 'application/json' } },
  );
  if (!res.ok) throw new Error(`Shopify Admin API ${path} → ${res.status}`);
  return (await res.json()) as T;
}

/** Topics REVSENTRY subscribes to. Order/refund events drive live ingestion. */
export const WEBHOOK_TOPICS = [
  'orders/create',
  'orders/updated',
  'refunds/create',
  'app/uninstalled',
] as const;

/**
 * Register REVSENTRY's webhooks on a store so Shopify pushes order/refund
 * events to /api/shopify/webhooks. Idempotent: Shopify returns 422 for a
 * topic+address that already exists, which we treat as success. Returns the
 * topics that are now subscribed. Best-effort per topic — one failure does not
 * abort the rest.
 */
export async function registerWebhooks(store: Store): Promise<string[]> {
  const address = `${env.appUrl}/api/shopify/webhooks`;
  const subscribed: string[] = [];

  for (const topic of WEBHOOK_TOPICS) {
    try {
      const res = await fetch(
        `https://${store.shopDomain}/admin/api/${env.shopify.apiVersion}/webhooks.json`,
        {
          method: 'POST',
          headers: {
            'X-Shopify-Access-Token': store.accessToken!,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ webhook: { topic, address, format: 'json' } }),
        },
      );
      // 201 created, or 422 when it already exists — both mean "subscribed".
      if (res.ok || res.status === 422) subscribed.push(topic);
    } catch {
      // network hiccup — the next OAuth/cron pass re-attempts registration
    }
  }
  return subscribed;
}

interface ShopifyOrder {
  created_at: string;
  total_price: string;
  refunds?: { created_at: string; transactions?: { amount: string }[] }[];
}

/**
 * Pull recent orders and aggregate them into daily MetricPoints, then persist.
 * Returns the number of days ingested.
 */
export async function ingestOrders(store: Store, days = 45): Promise<number> {
  const since = new Date(Date.now() - days * 86400_000).toISOString();
  const data = await adminRest<{ orders: ShopifyOrder[] }>(
    store,
    `orders.json?status=any&limit=250&created_at_min=${encodeURIComponent(since)}`,
  );

  const byDay = new Map<string, MetricPoint>();
  const bump = (date: string): MetricPoint => {
    let p = byDay.get(date);
    if (!p) {
      p = { date, revenue: 0, orders: 0, refunds: 0, refundAmount: 0 };
      byDay.set(date, p);
    }
    return p;
  };

  for (const o of data.orders) {
    const day = o.created_at.slice(0, 10);
    const p = bump(day);
    p.orders += 1;
    p.revenue += parseFloat(o.total_price) || 0;
    for (const r of o.refunds ?? []) {
      const rday = (r.created_at ?? o.created_at).slice(0, 10);
      const rp = bump(rday);
      rp.refunds += 1;
      for (const t of r.transactions ?? []) rp.refundAmount += parseFloat(t.amount) || 0;
    }
  }

  const points = [...byDay.values()];
  if (points.length) await upsertMetrics(store.id, points);
  return points.length;
}
