/**
 * Facts shared by the three legal documents (Terms, Privacy, Refunds).
 *
 * They are read as a set, and three documents that disagree about who the
 * operator is, how to contact them, or what the trial length is would be worse
 * than one. Everything they have in common lives here so it can only be changed
 * in one place.
 *
 * Nothing in this file is invented: the operator name matches what the site
 * already publishes on /about (FOUNDER in lib/constants.ts), and the trial
 * length matches both the customer-facing copy and the Paddle catalog created by
 * scripts/paddle-setup.mjs.
 */

export const LEGAL = {
  product: 'REVSENTRY',
  site: 'https://revsentry.org',

  /**
   * The seller of the software. This is NOT the merchant of record for payments
   * — Paddle is, and the Terms say so explicitly. The distinction matters: a
   * customer's card statement, refunds and sales tax are all Paddle's.
   */
  operator: 'Muhammad Abdullah Bhatti',
  operatorDescriptor: 'a sole trader established in Pakistan',

  /**
   * Required by Paddle's seller requirements and by most consumer-law regimes,
   * and the one field here that cannot be derived from the codebase.
   * Set this before submitting the site for Paddle's live review.
   */
  operatorAddress: '[POSTAL ADDRESS — REQUIRED BEFORE PADDLE LIVE REVIEW]',

  /** Governing law for the Terms. */
  jurisdiction: 'Pakistan',

  /** The single address published for support, legal and privacy notices. */
  contactEmail: 'support@revsentry.org',

  effective: '2 October 2026',
  updated: '2 October 2026',

  /** Days of free trial, before the first charge. */
  trialDays: 7,

  /** Paddle, as merchant of record, issues refunds under its own policy. */
  paddleRefundPolicyUrl: 'https://www.paddle.com/legal/refund-policy',
} as const;
