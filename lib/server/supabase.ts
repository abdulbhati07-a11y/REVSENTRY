/**
 * Minimal Supabase (PostgREST) client — zero dependencies, `fetch` only.
 *
 * Every call authenticates with the `service_role` key, which bypasses RLS.
 * That is deliberate: the five REVSENTRY tables keep RLS enabled with no
 * policies, so the `anon` key can read and write nothing while these
 * server-side routes retain full access. This module must never be imported
 * from a client component.
 *
 * Only the verbs the repository needs are implemented (select / insert / update
 * / upsert / delete, plus a Postgres-function call). Filters are passed through
 * as PostgREST query params, e.g. `{ id: 'eq.abc', created_at: 'gte.2026-01-01' }`.
 */

import { env } from './env';

export type PgFilters = Record<string, string | number | undefined>;

function base(): string {
  return `${env.supabase.url!.replace(/\/+$/, '')}/rest/v1`;
}

function headers(extra?: Record<string, string>): Record<string, string> {
  const key = env.supabase.serviceRoleKey!;
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
    ...extra,
  };
}

function qs(filters?: PgFilters, extra?: PgFilters): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...filters, ...extra })) {
    if (v !== undefined) p.append(k, String(v));
  }
  const s = p.toString();
  return s ? `?${s}` : '';
}

/** Throw with the PostgREST error body attached — those messages are precise. */
async function fail(res: Response, what: string): Promise<never> {
  let detail = '';
  try {
    detail = await res.text();
  } catch {
    /* body already consumed or empty */
  }
  throw new Error(`[supabase] ${what} failed (${res.status}): ${detail.slice(0, 400)}`);
}

/** SELECT rows. Pass `order`/`limit` through `opts`. */
export async function pgSelect<T>(
  table: string,
  filters?: PgFilters,
  opts?: { select?: string; order?: string; limit?: number },
): Promise<T[]> {
  const url =
    base() +
    `/${table}` +
    qs(filters, {
      select: opts?.select ?? '*',
      order: opts?.order,
      limit: opts?.limit,
    });

  const res = await fetch(url, { headers: headers(), cache: 'no-store' });
  if (!res.ok) return fail(res, `select ${table}`);
  return (await res.json()) as T[];
}

/** SELECT the first matching row, or undefined. */
export async function pgSelectOne<T>(
  table: string,
  filters: PgFilters,
  opts?: { select?: string; order?: string },
): Promise<T | undefined> {
  const rows = await pgSelect<T>(table, filters, { ...opts, limit: 1 });
  return rows[0];
}

/** INSERT one row and return it as stored. */
export async function pgInsert<T>(table: string, row: Record<string, unknown>): Promise<T> {
  const res = await fetch(`${base()}/${table}`, {
    method: 'POST',
    headers: headers({ Prefer: 'return=representation' }),
    body: JSON.stringify(row),
    cache: 'no-store',
  });
  if (!res.ok) return fail(res, `insert ${table}`);
  const rows = (await res.json()) as T[];
  return rows[0];
}

/** PATCH matching rows and return the first updated row (undefined if none). */
export async function pgUpdate<T>(
  table: string,
  filters: PgFilters,
  patch: Record<string, unknown>,
): Promise<T | undefined> {
  const res = await fetch(`${base()}/${table}${qs(filters)}`, {
    method: 'PATCH',
    headers: headers({ Prefer: 'return=representation' }),
    body: JSON.stringify(patch),
    cache: 'no-store',
  });
  if (!res.ok) return fail(res, `update ${table}`);
  const rows = (await res.json()) as T[];
  return rows[0];
}

/**
 * UPSERT rows, merging on `onConflict` columns. Requires a unique index on
 * those columns — `metric_points` uses its `(store_id, date)` primary key and
 * `stores` uses the `shop_domain` unique constraint.
 */
export async function pgUpsert<T>(
  table: string,
  rows: Record<string, unknown>[],
  onConflict: string,
): Promise<T[]> {
  if (!rows.length) return [];
  const res = await fetch(`${base()}/${table}${qs({ on_conflict: onConflict })}`, {
    method: 'POST',
    headers: headers({ Prefer: 'resolution=merge-duplicates,return=representation' }),
    body: JSON.stringify(rows),
    cache: 'no-store',
  });
  if (!res.ok) return fail(res, `upsert ${table}`);
  return (await res.json()) as T[];
}

/**
 * DELETE matching rows and return how many were removed.
 *
 * The count comes from the `Content-Range` header (`*​/N`) rather than a returned
 * body: housekeeping deletes can match a large number of rows, and there is no
 * reason to ship them all back over the wire just to size the result.
 */
export async function pgDelete(table: string, filters: PgFilters): Promise<number> {
  const res = await fetch(`${base()}/${table}${qs(filters)}`, {
    method: 'DELETE',
    headers: headers({ Prefer: 'count=exact' }),
    cache: 'no-store',
  });
  if (!res.ok) return fail(res, `delete ${table}`);
  const range = res.headers.get('content-range') ?? '';
  const n = Number(range.split('/')[1]);
  return Number.isFinite(n) ? n : 0;
}

/**
 * Call a Postgres function through PostgREST (POST /rest/v1/rpc/<fn>) and return
 * its result. Used for `bump_rate_limit`, whose increment-and-return must happen
 * atomically inside the database rather than as a client-side read-then-write.
 */
export async function pgRpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const res = await fetch(`${base()}/rpc/${fn}`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify(args),
    cache: 'no-store',
  });
  if (!res.ok) return fail(res, `rpc ${fn}`);
  return (await res.json()) as T;
}
