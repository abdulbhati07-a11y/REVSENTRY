/** Domain model shared across the server layer. */

export type PlanId = 'STARTER' | 'GROWTH' | 'SCALE';

export type SubscriptionStatus =
  | 'none'
  | 'trialing'
  | 'active'
  | 'past_due'
  | 'canceled';

export interface User {
  id: string;
  email: string;
  /** scrypt hash, stored as `salt:hash` (both hex). */
  passwordHash: string;
  storeName: string;
  createdAt: string;
  /** Legacy Stripe billing identity. Kept so historical rows still map. */
  stripeCustomerId?: string;
  /**
   * Paddle customer id (`ctm_…`). Deliberately separate from the Stripe column
   * above: the two ids are issued by different companies and are never
   * interchangeable, so sharing one column would silently overwrite a real
   * identifier and make every historical lookup a guess.
   */
  paddleCustomerId?: string;
  plan?: PlanId;
  subscriptionStatus: SubscriptionStatus;
  /** Optional per-user alert routing. */
  alertEmail?: string;
  alertPhone?: string;
}

export interface Store {
  id: string;
  userId: string;
  shopDomain: string;
  /** Shopify Admin API access token (offline, expiring). */
  accessToken?: string;
  /**
   * Renews `accessToken`. Shopify rotates it on every refresh, so it is always
   * written together with `tokenExpiresAt`.
   *
   * Absent on a store installed before Shopify retired non-expiring offline
   * tokens. That row's permanent token is refused by the Admin API, so it needs
   * a reconnect rather than a refresh — nothing here can upgrade it.
   */
  refreshToken?: string;
  /** When `accessToken` stops being accepted (ISO). Absent for a legacy token. */
  tokenExpiresAt?: string;
  installedAt?: string;
  /** Detection sensitivity: percentage drop that trips an alert. */
  dropThresholdPct: number;
  currency?: string;
  timeZone?: string;
  lastSyncedAt?: string;
  syncError?: string;
}

/** One day of aggregated store metrics. */
export interface MetricPoint {
  date: string; // YYYY-MM-DD
  revenue: number;
  orders: number;
  refunds: number;
  refundAmount: number;
  sessions?: number;
  /** GA4 sessions containing the purchase key event, as a percentage. */
  conversionRate?: number;
  adSpend?: number;
}

export type AlertSeverity = 'info' | 'warn' | 'critical';

export interface Alert {
  id: string;
  storeId: string;
  createdAt: string;
  metric: string;
  currentValue: number;
  baselineValue: number;
  deltaPct: number;
  severity: AlertSeverity;
  cause?: string;
  confidence?: number;
  analysisSource?: 'ai' | 'rules';
  action?: string;
  channelsSent: string[];
}
