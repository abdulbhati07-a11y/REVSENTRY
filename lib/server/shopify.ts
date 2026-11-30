/**
 * Shopify OAuth + Admin API ingestion. Implemented with fetch + node:crypto
 * (no SDK). All functions assume `configured.shopify` is true; callers guard.
 */

import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from './env';
import { upsertMetrics, updateStore } from './db';
import type { MetricPoint, Store } from './types';
import { dayKey, shiftDay } from './dates';
import { enrichMetrics } from './storeAnalytics';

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

/** The Shopify OAuth token endpoint. Every grant — code and refresh — posts here. */
function tokenEndpoint(shop: string): string {
  return `https://${shop}/admin/oauth/access_token`;
}

/**
 * A token pair from the token endpoint.
 *
 * `accessToken` is always present. The other two are absent when Shopify answers
 * with a legacy non-expiring token, which is why they are optional rather than
 * assumed: a store holding one of those is exactly the store that needs
 * reconnecting, and this shape is what makes that state representable.
 */
export interface OfflineToken {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: string;
}

interface TokenResponse {
  access_token?: string;
  expires_in?: number;
  refresh_token?: string;
}

/** Read a token-endpoint body into the shape the repository stores. */
function readToken(json: TokenResponse): OfflineToken {
  if (!json.access_token) throw new Error('Shopify token response contained no access_token');
  const token: OfflineToken = { accessToken: json.access_token };
  if (json.refresh_token) token.refreshToken = json.refresh_token;
  // Read the lifetime Shopify reports rather than assuming its ~1 hour, which is
  // what its own docs ask for and what keeps this correct if the value changes.
  if (typeof json.expires_in === 'number' && json.expires_in > 0) {
    token.expiresAt = new Date(Date.now() + json.expires_in * 1000).toISOString();
  }
  return token;
}

/**
 * Exchange an OAuth code for an **expiring** offline access token.
 *
 * `expiring: 1` is what asks for one. Without it Shopify issues the legacy
 * permanent token, and the Admin API now answers every call made with one:
 *
 *   [API] Non-expiring access tokens are no longer accepted for the Admin API.
 *
 * That is the failure this parameter fixes — a store that installed cleanly,
 * showed as connected, and silently ingested nothing for its whole life. Asking
 * for an expiring token is also what makes the response carry the
 * `refresh_token` below, without which the store would work for an hour and
 * then stop.
 */
export async function exchangeToken(shop: string, code: string): Promise<OfflineToken> {
  const res = await fetch(tokenEndpoint(shop), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id: env.shopify.apiKey,
      client_secret: env.shopify.apiSecret,
      code,
      expiring: 1,
    }),
  });
  if (!res.ok) throw new Error(`Shopify token exchange failed: ${res.status}`);
  return readToken((await res.json()) as TokenResponse);
}

/**
 * Renew an expiring offline token.
 *
 * Refresh tokens last 90 days and rotate on every use, so the pair this returns
 * must be persisted before anything else depends on it — `saveOfflineToken`
 * does that, and is the only caller.
 *
 * A 401 means the refresh token itself is spent: expired, revoked, or the app
 * was uninstalled. Retrying cannot help and the merchant has to reconnect, so
 * the error names that instead of leaving a bare status code in the sweep log.
 */
export async function refreshAccessToken(store: Store): Promise<OfflineToken> {
  if (!store.refreshToken) {
    throw new Error(`Shopify refresh unavailable for ${store.shopDomain}: no refresh token stored`);
  }
  const res = await fetch(tokenEndpoint(store.shopDomain), {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      client_id: env.shopify.apiKey!,
      client_secret: env.shopify.apiSecret!,
      refresh_token: store.refreshToken,
    }),
  });
  if (!res.ok) {
    throw new Error(
      `Shopify token refresh failed for ${store.shopDomain}: ${res.status}` +
        (res.status === 401 ? ' — refresh token expired or revoked, reconnect the store' : ''),
    );
  }
  return readToken((await res.json()) as TokenResponse);
}

/** Renew this long before expiry, so a token cannot lapse mid-request. */
const REFRESH_MARGIN_MS = 5 * 60 * 1000;

/**
 * Persist a refreshed pair, on the row and on the in-flight `store` object so
 * the rest of this pass keeps using the new credentials.
 */
async function saveOfflineToken(store: Store, token: OfflineToken): Promise<void> {
  store.accessToken = token.accessToken;
  if (token.refreshToken) store.refreshToken = token.refreshToken;
  if (token.expiresAt) store.tokenExpiresAt = token.expiresAt;
  await updateStore(store.id, {
    accessToken: store.accessToken,
    refreshToken: store.refreshToken,
    tokenExpiresAt: store.tokenExpiresAt,
  });
}

/**
 * Renew the access token when it is close to expiry.
 *
 * A store with no recorded expiry is left alone: it holds either a legacy
 * permanent token or none at all, so there is no expiry to schedule against and
 * no refresh token to renew with. Those are refused by the Admin API anyway,
 * and `adminRest` below is what surfaces that.
 */
async function ensureFreshToken(store: Store): Promise<void> {
  if (!store.refreshToken || !store.tokenExpiresAt) return;
  const expiresAt = Date.parse(store.tokenExpiresAt);
  if (!Number.isFinite(expiresAt) || expiresAt - Date.now() > REFRESH_MARGIN_MS) return;
  await saveOfflineToken(store, await refreshAccessToken(store));
}

/** One Admin API call with whatever token the store currently holds. */
function adminFetch(store: Store, path: string, init?: RequestInit): Promise<Response> {
  return fetch(`https://${store.shopDomain}/admin/api/${env.shopify.apiVersion}/${path}`, {
    ...init,
    headers: {
      'X-Shopify-Access-Token': store.accessToken!,
      'Content-Type': 'application/json',
      ...(init?.headers as Record<string, string> | undefined),
    },
  });
}

/**
 * One authenticated Admin API request, renewing the token when it needs it.
 *
 * Every Admin API call in this module goes through here — ingestion and webhook
 * registration alike — which is the point: the token is renewed in one place
 * rather than in each caller, so a path added later cannot forget to.
 */
async function adminRequest(store: Store, path: string, init?: RequestInit): Promise<Response> {
  await ensureFreshToken(store);

  const send = () => adminFetch(store, path, init);
  const res = await send();
  if (res.status !== 401 || !store.refreshToken) return res;

  // Died earlier than its recorded expiry — revoked, or a clock we disagree
  // with. One refresh and one retry, never a loop: a second 401 means the
  // refresh token is gone too, and that is `refreshAccessToken`'s error to
  // explain rather than something to keep retrying here.
  await saveOfflineToken(store, await refreshAccessToken(store));
  return send();
}

/**
 * One Admin API GET. Returns the parsed body *and* the raw `Link` header so a
 * paging caller (see `ingestOrders`) can follow the `next` cursor. Throws on any
 * non-2xx exactly as before — the header is purely additive.
 */
async function adminRest<T>(
  store: Store,
  path: string,
): Promise<{ data: T; link: string | null }> {
  const res = await adminRequest(store, path);
  if (!res.ok) throw new Error(`Shopify Admin API ${path} → ${res.status}`);
  return { data: (await res.json()) as T, link: res.headers?.get('link') ?? null };
}

/**
 * Pull the `page_info` cursor of the `rel="next"` link out of a Shopify `Link`
 * header, or null when there is no next page (or the header is malformed).
 *
 * Shopify's header looks like:
 *   <https://shop/admin/api/2026-07/orders.json?limit=250&page_info=abc>; rel="next", <…>; rel="previous"
 * Some responses instead carry `rel=next` as a query parameter inside the URL,
 * so both spellings are accepted. A segment that yields no page_info is skipped
 * rather than guessed at — that, plus the repeat guard in `ingestOrders`, is what
 * keeps malformed metadata from turning into an endless paging loop.
 */
export function nextPageInfo(linkHeader: string | null): string | null {
  if (!linkHeader) return null;
  for (const segment of linkHeader.split(',')) {
    const urlMatch = segment.match(/<([^>]*)>/);
    if (!urlMatch) continue;
    const rawUrl = urlMatch[1];
    const afterUrl = segment.slice(urlMatch.index! + urlMatch[0].length);
    const rel =
      rawUrl.match(/[?&]rel=([^&>]+)/)?.[1] ??
      afterUrl.match(/rel\s*=\s*"?([^";]+)"?/)?.[1] ??
      '';
    if (rel.trim() !== 'next') continue;
    const info = rawUrl.match(/[?&]page_info=([^&>]+)/)?.[1];
    if (info) return decodeURIComponent(info);
  }
  return null;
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
      const res = await adminRequest(store, 'webhooks.json', {
        method: 'POST',
        body: JSON.stringify({ webhook: { topic, address, format: 'json' } }),
      });
      // 201 created, or 422 when it already exists — both mean "subscribed".
      // Anything else is a real refusal, most often the 403 Shopify returns for
      // orders/* and refunds/* until the app is approved for protected customer
      // data. Swallowing it would leave the store silently without real-time
      // ingestion, so it is logged with the body Shopify gives us.
      if (res.ok || res.status === 422) {
        subscribed.push(topic);
      } else {
        let detail = '';
        try {
          detail = (await res.text()).slice(0, 300);
        } catch {
          // body already consumed or unreadable — the status alone is enough
        }
        console.warn(
          `[shopify] webhook ${topic} NOT registered on ${store.shopDomain}: ` +
            `${res.status} ${detail}`,
        );
      }
    } catch (err) {
      // Network hiccup. Nothing re-registers on its own — this only runs during
      // OAuth — so the failure is logged rather than dropped.
      console.warn(`[shopify] webhook ${topic} registration errored on ${store.shopDomain}:`, err);
    }
  }
  return subscribed;
}

interface ShopifyOrder {
  created_at: string;
  total_price: string;
  currency?: string;
  total_price_set?: { shop_money: { amount: string; currency_code: string } };
  financial_status?: string;
  cancelled_at?: string | null;
  test?: boolean;
  refunds?: { created_at: string; transactions?: {
    amount: string; currency?: string; kind?: string; status?: string;
    amount_set?: { shop_money: { amount: string; currency_code: string } };
  }[] }[];
}

/**
 * Pull recent orders and aggregate them into daily MetricPoints, then persist.
 * Returns the number of days ingested.
 *
 * Paging: Shopify caps a REST list at 250 records and hands back a `Link`
 * header carrying an opaque `page_info` cursor. We follow it until it stops
 * offering a `next`, so a store with more than 250 orders in the window is fully
 * ingested rather than silently truncated. The first request applies the window
 * filter; later ones carry only `limit` + `page_info`, because the cursor already
 * encodes the original filters (Shopify rejects combining page_info with
 * updated_at_min). Every order lands in the same `byDay` map, so a day split
 * across two pages still merges into one MetricPoint — never a duplicate row.
 */
export async function ingestOrders(store: Store, days = 45): Promise<number> {
  // Refresh shop metadata on every reconciliation: currency/timezone changes
  // must not silently change the units of an existing baseline.
  const { data: metadata } = await adminRest<{ shop: { currency: string; iana_timezone: string } }>(store, 'shop.json?fields=currency,iana_timezone');
  const { currency, iana_timezone: timeZone } = metadata.shop ?? {};
  if (!currency || !timeZone) throw new Error('Shopify shop currency/timezone unavailable');
  if (store.currency && store.currency !== currency) throw new Error('Store currency changed; rebuild metric history before resuming');
  if (store.timeZone && store.timeZone !== timeZone) throw new Error('Store timezone changed; rebuild metric history before resuming');
  store.currency = currency;
  store.timeZone = timeZone;
  const today = dayKey(new Date(), timeZone);
  const first = shiftDay(today, -days);
  const since = `${shiftDay(first, -1)}T00:00:00Z`;
  const decimals = new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
  const scale = 10 ** decimals;
  const amount = (raw: string, code?: string) => {
    if (code !== currency) throw new Error('Shopify amount currency does not match store currency');
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 0) throw new Error('Invalid Shopify monetary amount');
    return Math.round(n * scale);
  };

  const byDay = new Map<string, MetricPoint>();
  const bump = (date: string): MetricPoint => {
    let p = byDay.get(date);
    if (!p) {
      p = { date, revenue: 0, orders: 0, refunds: 0, refundAmount: 0 };
      byDay.set(date, p);
    }
    return p;
  };

  // Explicit zeros are observations after a successful full reconciliation.
  // Never write them before all Shopify pages have been read successfully.
  for (let date = first; date <= today; date = shiftDay(date, 1)) bump(date);
  let path: string | null =
    `orders.json?status=any&limit=250&updated_at_min=${encodeURIComponent(since)}`;
  const seenCursors = new Set<string>();

  while (path) {
    const { data, link } = await adminRest<{ orders: ShopifyOrder[] }>(store, path);
    if (!Array.isArray(data.orders)) throw new Error('Invalid Shopify orders response; reconciliation incomplete');

    for (const o of data.orders ?? []) {
      if (o.test || o.cancelled_at || !['paid', 'partially_refunded', 'refunded'].includes(o.financial_status ?? '')) continue;
      const day = dayKey(new Date(o.created_at), timeZone);
      if (day >= first && day <= today) {
        const p = bump(day);
        const money = o.total_price_set?.shop_money;
        p.orders += 1;
        p.revenue += amount(money?.amount ?? o.total_price, money?.currency_code ?? o.currency);
      }
      for (const r of o.refunds ?? []) {
        const rday = dayKey(new Date(r.created_at), timeZone);
        if (rday < first || rday > today) continue;
        const rp = bump(rday);
        let refunded = 0;
        for (const t of r.transactions ?? []) {
          if (t.kind !== 'refund' || t.status !== 'success') continue;
          const money = t.amount_set?.shop_money;
          refunded += amount(money?.amount ?? t.amount, money?.currency_code ?? t.currency);
        }
        if (refunded > 0) { rp.refunds += 1; rp.refundAmount += refunded; }
      }
    }

    const cursor = nextPageInfo(link);
    // A repeated cursor is a failed reconciliation, never a successful partial
    // report that would overwrite unread days with zero.
    if (cursor && seenCursors.has(cursor)) throw new Error('Shopify repeated a pagination cursor; reconciliation incomplete');
    if (!cursor) break;
    seenCursors.add(cursor);
    path = `orders.json?limit=250&page_info=${encodeURIComponent(cursor)}`;
  }

  const points = [...byDay.values()].map((p) => ({ ...p, revenue: (p.revenue - p.refundAmount) / scale, refundAmount: p.refundAmount / scale }));
  await enrichMetrics(store, points);
  await upsertMetrics(store.id, points);
  const lastSyncedAt = new Date().toISOString();
  await updateStore(store.id, { currency, timeZone, lastSyncedAt, syncError: '' });
  store.lastSyncedAt = lastSyncedAt;
  store.syncError = undefined;
  return points.length;
}
