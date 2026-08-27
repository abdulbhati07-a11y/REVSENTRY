/**
 * Zero-dependency persistence.
 *
 * A JSON-file store behind a small repository API. This keeps the whole backend
 * runnable locally with no database server and no native modules. The API is
 * intentionally narrow so it can be swapped for Postgres/Prisma later without
 * touching callers — replace the read/write internals only.
 *
 * NOTE: file persistence is for local/dev and single-instance use. On a
 * read-only or multi-instance host (e.g. serverless), point `REVSENTRY_DATA_DIR`
 * at a writable volume or replace this module with a real database adapter.
 */

import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Alert, MetricPoint, Store, User } from './types';

interface Schema {
  users: User[];
  stores: Store[];
  // metrics keyed by storeId → date-sorted points
  metrics: Record<string, MetricPoint[]>;
  alerts: Alert[];
}

const DATA_DIR = process.env.REVSENTRY_DATA_DIR ?? join(process.cwd(), '.data');
const DATA_FILE = join(DATA_DIR, 'revsentry.json');

const empty: Schema = { users: [], stores: [], metrics: {}, alerts: [] };

let cache: Schema | null = null;

function load(): Schema {
  if (cache) return cache;
  let next: Schema;
  try {
    if (existsSync(DATA_FILE)) {
      next = { ...empty, ...JSON.parse(readFileSync(DATA_FILE, 'utf8')) };
    } else {
      next = { ...empty };
    }
  } catch {
    next = { ...empty };
  }
  cache = next;
  return next;
}

function persist() {
  if (!cache) return;
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
  writeFileSync(DATA_FILE, JSON.stringify(cache, null, 2), 'utf8');
}

export function newId(): string {
  return randomUUID();
}

/* ----------------------------- users ----------------------------- */

export function findUserByEmail(email: string): User | undefined {
  return load().users.find((u) => u.email.toLowerCase() === email.toLowerCase());
}

export function findUserById(id: string): User | undefined {
  return load().users.find((u) => u.id === id);
}

export function findUserByStripeCustomer(customerId: string): User | undefined {
  return load().users.find((u) => u.stripeCustomerId === customerId);
}

export function insertUser(user: User): User {
  load().users.push(user);
  persist();
  return user;
}

export function updateUser(id: string, patch: Partial<User>): User | undefined {
  const db = load();
  const u = db.users.find((x) => x.id === id);
  if (!u) return undefined;
  Object.assign(u, patch);
  persist();
  return u;
}

/* ----------------------------- stores ----------------------------- */

export function findStoresByUser(userId: string): Store[] {
  return load().stores.filter((s) => s.userId === userId);
}

export function getAllStores(): Store[] {
  return load().stores;
}

export function findStoreByDomain(shopDomain: string): Store | undefined {
  return load().stores.find((s) => s.shopDomain === shopDomain);
}

export function findStoreById(id: string): Store | undefined {
  return load().stores.find((s) => s.id === id);
}

export function upsertStore(store: Store): Store {
  const db = load();
  const existing = db.stores.find((s) => s.shopDomain === store.shopDomain);
  if (existing) {
    Object.assign(existing, store, { id: existing.id });
    persist();
    return existing;
  }
  db.stores.push(store);
  persist();
  return store;
}

export function updateStore(id: string, patch: Partial<Store>): Store | undefined {
  const db = load();
  const s = db.stores.find((x) => x.id === id);
  if (!s) return undefined;
  Object.assign(s, patch, { id: s.id });
  persist();
  return s;
}

/* ----------------------------- metrics ----------------------------- */

export function getMetrics(storeId: string): MetricPoint[] {
  return load().metrics[storeId] ?? [];
}

/** Merge points by date (upsert), keeping the series sorted ascending. */
export function upsertMetrics(storeId: string, points: MetricPoint[]) {
  const db = load();
  const byDate = new Map<string, MetricPoint>();
  for (const p of db.metrics[storeId] ?? []) byDate.set(p.date, p);
  for (const p of points) byDate.set(p.date, { ...byDate.get(p.date), ...p });
  db.metrics[storeId] = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
  persist();
}

/* ----------------------------- alerts ----------------------------- */

export function insertAlert(alert: Alert): Alert {
  load().alerts.unshift(alert);
  persist();
  return alert;
}

export function getAlerts(storeId: string, limit = 20): Alert[] {
  return load().alerts.filter((a) => a.storeId === storeId).slice(0, limit);
}

export function recentAlertExists(storeId: string, metric: string, withinMs: number): boolean {
  const since = Date.now() - withinMs;
  return load().alerts.some(
    (a) => a.storeId === storeId && a.metric === metric && Date.parse(a.createdAt) >= since,
  );
}
