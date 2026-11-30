/**
 * AI cause analysis. Given a detected signal + recent context, produce a likely
 * observation and a suggested investigation. Uses the Anthropic
 * Messages API when configured; otherwise falls back to a deterministic
 * rule-based observation. Neither path reports calibrated causal confidence.
 */

import { env, configured } from './env';
import type { Signal } from './detection';
import type { MetricPoint } from './types';

export interface CauseAnalysis {
  cause: string;
  confidence?: number;
  source: 'ai' | 'rules';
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
    conversionRate: p.conversionRate,
    adSpend: p.adSpend,
  }));

  const prompt = [
    `You are REVSENTRY, a revenue analyst for the Shopify store "${store.shopDomain}".`,
    `A drop was detected in ${signal.label}: current ${signal.currentValue} vs baseline ${signal.baselineValue} (${signal.deltaPct}%).`,
    `Recent daily metrics (JSON): ${JSON.stringify(context)}.`,
    `These are daily aggregates, not causal evidence. Explain the observed change and propose one investigation step.`,
    `Never claim a verified cause, shipping/settings change, broken checkout, particular product, device, traffic source, or recovery. None of those are observed here.`,
    `Missing metrics are unknown, not zero. Say that the cause is unverified. Do not give a confidence score.`,
    `Respond with ONLY minified JSON: {"cause":"...","action":"..."}.`,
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
  if (typeof parsed.cause !== 'string' || !parsed.cause.trim() || typeof parsed.action !== 'string' || !parsed.action.trim()) throw new Error('Invalid AI explanation');
  return {
    cause: `Unverified AI suggestion: ${parsed.cause.trim().slice(0, 1000)}`,
    source: 'ai',
    action: parsed.action.trim().slice(0, 1000),
  };
}

function heuristic(signal: Signal): CauseAnalysis {
  return {
    cause: `${signal.label} ${signal.deltaPct < 0 ? 'fell' : 'rose'} ${Math.abs(signal.deltaPct)}% against the preceding daily baseline. The underlying cause has not been verified.`,
    source: 'rules',
    action: signal.metric === 'adSpend'
      ? 'Review daily spend and campaign delivery in Meta Ads Manager.'
      : signal.metric === 'conversion'
        ? 'Review the purchase key event and session report in GA4, then test checkout.'
        : 'Compare the reporting dates and underlying orders/refunds in Shopify before taking action.',
  };
}
