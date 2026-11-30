import { createSign } from 'node:crypto';
import type { MetricPoint, Store } from './types';

type Mapping = { ga4PropertyId?: string; metaAdAccountId?: string };

// Only the server operator may map stores to provider accounts. A merchant
// cannot select another tenant's property by submitting an ID from the browser.
function mapping(shop: string): Mapping {
  const raw = process.env.STORE_ANALYTICS_CONFIG;
  if (!raw) return {};
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Invalid STORE_ANALYTICS_CONFIG');
  const config = (parsed as Record<string, Mapping>)[shop] ?? {};
  if (config.ga4PropertyId && !/^\d+$/.test(config.ga4PropertyId)) throw new Error('Invalid GA4 property ID');
  if (config.metaAdAccountId && !/^act_\d+$/.test(config.metaAdAccountId)) throw new Error('Invalid Meta ad account ID');
  return config;
}

async function json<T>(url: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(15000), cache: 'no-store' });
  if (!res.ok) throw new Error(`Analytics provider ${new URL(url).hostname} returned HTTP ${res.status}`);
  return res.json() as Promise<T>;
}

async function googleToken(): Promise<string> {
  const email = process.env.GA4_SERVICE_ACCOUNT_EMAIL;
  const key = process.env.GA4_SERVICE_ACCOUNT_PRIVATE_KEY?.replace(/\\n/g, '\n');
  if (!email || !key) throw new Error('GA4 service account credentials missing');
  const now = Math.floor(Date.now() / 1000);
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const unsigned = `${encode({ alg: 'RS256', typ: 'JWT' })}.${encode({ iss: email, scope: 'https://www.googleapis.com/auth/analytics.readonly', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 })}`;
  const signature = createSign('RSA-SHA256').update(unsigned).sign(key, 'base64url');
  const result = await json<{ access_token?: string }>('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${signature}` }),
  });
  if (!result.access_token) throw new Error('GA4 token response missing access token');
  return result.access_token;
}

/** Daily provider readings. Missing configuration stays unknown, never zero. */
export async function enrichMetrics(store: Store, points: MetricPoint[]): Promise<void> {
  const config = mapping(store.shopDomain);
  const byDate = new Map(points.map((p) => [p.date, p]));
  const startDate = points[0].date;
  const endDate = points[points.length - 1].date;

  if (config.ga4PropertyId) {
    const token = await googleToken();
    const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
    const property = await json<{ timeZone: string }>(`https://analyticsadmin.googleapis.com/v1beta/properties/${config.ga4PropertyId}`, { headers });
    if (property.timeZone !== store.timeZone) throw new Error('GA4 timezone must match the Shopify store timezone');
    const report = await json<{
      rowCount?: number;
      dimensionHeaders?: { name: string }[];
      metricHeaders?: { name: string }[];
      metadata?: { subjectToThresholding?: boolean; samplingMetadatas?: unknown[] };
      rows?: { dimensionValues: { value: string }[]; metricValues: { value: string }[] }[];
    }>(`https://analyticsdata.googleapis.com/v1beta/properties/${config.ga4PropertyId}:runReport`, {
      method: 'POST', headers,
      body: JSON.stringify({ dateRanges: [{ startDate, endDate }], dimensions: [{ name: 'date' }], metrics: [{ name: 'sessions' }, { name: 'sessionKeyEventRate:purchase' }], limit: 1000, keepEmptyRows: true }),
    });
    if (report.dimensionHeaders?.[0]?.name !== 'date' || report.metricHeaders?.[0]?.name !== 'sessions' || report.metricHeaders?.[1]?.name !== 'sessionKeyEventRate:purchase') throw new Error('Invalid GA4 report columns');
    if (report.metadata?.subjectToThresholding || report.metadata?.samplingMetadatas?.length) throw new Error('GA4 report is thresholded or sampled; conversion analysis paused');
    if ((report.rowCount ?? 0) > (report.rows?.length ?? 0)) throw new Error('GA4 report is incomplete');
    const readings = new Map<string, { sessions: number; conversionRate: number }>();
    for (const row of report.rows ?? []) {
      const raw = row.dimensionValues[0]?.value ?? '';
      const date = `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}`;
      const sessions = Number(row.metricValues[0]?.value);
      const rate = Number(row.metricValues[1]?.value);
      if (!Number.isInteger(sessions) || sessions < 0 || !Number.isFinite(rate) || rate < 0 || rate > 1 || !byDate.has(date)) throw new Error('Invalid GA4 daily reading');
      if (readings.has(date)) throw new Error('Duplicate GA4 reporting date');
      readings.set(date, { sessions, conversionRate: rate * 100 });
    }
    for (const p of points) {
      const reading = readings.get(p.date);
      p.sessions = reading?.sessions ?? 0;
      // A zero-session day has no defined conversion rate.
      p.conversionRate = reading && reading.sessions > 0 ? reading.conversionRate : undefined;
    }
  }

  if (config.metaAdAccountId) {
    const token = process.env.META_ACCESS_TOKEN;
    const version = process.env.META_API_VERSION ?? 'v25.0';
    if (!token) throw new Error('META_ACCESS_TOKEN missing');
    if (!/^v\d+\.\d+$/.test(version)) throw new Error('Invalid META_API_VERSION');
    const base = `https://graph.facebook.com/${version}/${config.metaAdAccountId}`;
    const headers = { Authorization: `Bearer ${token}` };
    const account = await json<{ currency: string; timezone_name: string }>(`${base}?fields=currency,timezone_name`, { headers });
    if (account.currency !== store.currency) throw new Error('Meta ad account currency must match the Shopify store currency');
    if (account.timezone_name !== store.timeZone) throw new Error('Meta ad account timezone must match the Shopify store timezone');
    const params = new URLSearchParams({ fields: 'date_start,spend,account_currency', level: 'account', time_increment: '1', time_range: JSON.stringify({ since: startDate, until: endDate }), limit: '100' });
    const readings = new Map<string, number>();
    const cursors = new Set<string>();
    while (true) {
      const report = await json<{ data?: { date_start: string; spend: string; account_currency: string }[]; paging?: { next?: string; cursors?: { after?: string } } }>(`${base}/insights?${params}`, { headers });
      if (!Array.isArray(report.data)) throw new Error('Invalid Meta insights response');
      for (const row of report.data) {
        const spend = Number(row.spend);
        if (row.account_currency !== store.currency || !Number.isFinite(spend) || spend < 0 || !byDate.has(row.date_start)) throw new Error('Invalid Meta daily spend');
        if (readings.has(row.date_start)) throw new Error('Duplicate Meta reporting date');
        readings.set(row.date_start, spend);
      }
      if (!report.paging?.next) break;
      const cursor = report.paging.cursors?.after;
      if (!cursor || cursors.has(cursor)) throw new Error('Meta insights pagination incomplete');
      cursors.add(cursor);
      params.set('after', cursor);
    }
    for (const p of points) p.adSpend = readings.get(p.date) ?? 0;
  }
}
