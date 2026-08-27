/**
 * AI cause analysis. Given a detected signal + recent context, produce a likely
 * cause, a confidence score, and a recommended action. Uses the Anthropic
 * Messages API when configured; otherwise falls back to a deterministic
 * heuristic so the pipeline always returns something useful.
 */

import { env, configured } from './env';
import type { Signal } from './detection';
import type { MetricPoint } from './types';

export interface CauseAnalysis {
  cause: string;
  confidence: number; // 0..100
  action: string;
}

export async function analyzeCause(
  signal: Signal,
  store: { shopDomain: string },
  recent: MetricPoint[],
): Promise<CauseAnalysis> {
  if (configured.anthropic) {
    try {
      return await analyzeWithClaude(signal, store, recent);
    } catch {
      // fall through to heuristic on any API error
    }
  }
  return heuristic(signal);
}

async function analyzeWithClaude(
  signal: Signal,
  store: { shopDomain: string },
  recent: MetricPoint[],
): Promise<CauseAnalysis> {
  const context = recent.slice(-14).map((p) => ({
    date: p.date,
    revenue: p.revenue,
    orders: p.orders,
    refunds: p.refunds,
    sessions: p.sessions,
  }));

  const prompt = [
    `You are REVSENTRY, a revenue analyst for the Shopify store "${store.shopDomain}".`,
    `A drop was detected in ${signal.label}: current ${signal.currentValue} vs baseline ${signal.baselineValue} (${signal.deltaPct}%).`,
    `Recent daily metrics (JSON): ${JSON.stringify(context)}.`,
    `Give the single most likely cause, a confidence 0-100, and one concrete recommended action.`,
    `Respond with ONLY minified JSON: {"cause":"...","confidence":87,"action":"..."}.`,
  ].join('\n');

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': env.anthropic.apiKey!,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: env.anthropic.model,
      max_tokens: 400,
      messages: [{ role: 'user', content: prompt }],
    }),
  });
  if (!res.ok) throw new Error(`Anthropic API ${res.status}`);
  const json = (await res.json()) as { content: { text: string }[] };
  const text = json.content?.map((c) => c.text).join('') ?? '';
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('No JSON in AI response');
  const parsed = JSON.parse(match[0]) as Partial<CauseAnalysis>;
  return {
    cause: String(parsed.cause ?? heuristic(signal).cause),
    confidence: clamp(Number(parsed.confidence ?? 70), 1, 99),
    action: String(parsed.action ?? heuristic(signal).action),
  };
}

function heuristic(signal: Signal): CauseAnalysis {
  const map: Record<string, CauseAnalysis> = {
    revenue: {
      cause: `Revenue fell ${Math.abs(signal.deltaPct)}% below its 7-day baseline — most often a traffic dip, a checkout regression, or a lapsed ad campaign.`,
      confidence: 74,
      action: 'Check yesterday\'s ad spend and checkout completion rate; compare traffic sources vs last week.',
    },
    orders: {
      cause: `Order volume dropped ${Math.abs(signal.deltaPct)}% — likely reduced traffic or a friction point in the product-to-cart flow.`,
      confidence: 72,
      action: 'Verify top product pages load and add-to-cart works on mobile; review campaign delivery.',
    },
    conversion: {
      cause: `Conversion fell ${Math.abs(signal.deltaPct)}% while sessions held — points to a checkout, shipping-rate, or payment issue.`,
      confidence: 78,
      action: 'Test the full mobile checkout and review recent shipping/discount changes.',
    },
    refundRate: {
      cause: `Refund rate rose ${Math.abs(signal.deltaPct)}% — often a product quality, sizing, or fulfillment problem on a specific SKU.`,
      confidence: 70,
      action: 'Identify which products drove refunds this week and inspect their reviews and fulfillment.',
    },
  };
  return map[signal.metric] ?? {
    cause: `${signal.label} moved ${signal.deltaPct}% vs baseline.`,
    confidence: 65,
    action: 'Review the underlying store data for this metric.',
  };
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, isFinite(n) ? n : lo));
}
