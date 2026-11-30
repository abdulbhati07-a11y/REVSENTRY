/**
 * Alert delivery: Slack, email (Resend), SMS (Twilio) — all over fetch.
 * Each channel no-ops (and is skipped) when its integration isn't configured.
 * Channel availability is also gated by the store owner's plan.
 */

import { env, configured } from './env';
import type { Alert, PlanId } from './types';

type Channel = 'slack' | 'email' | 'sms';

const PLAN_CHANNELS: Record<PlanId, Channel[]> = {
  STARTER: ['email'],
  GROWTH: ['slack', 'email', 'sms'],
  SCALE: ['slack', 'email', 'sms'],
};

export interface AlertRecipient {
  email?: string;
  phone?: string;
}

function summarize(alert: Alert): string {
  const dir = alert.deltaPct < 0 ? 'dropped' : 'rose';
  return `⚠️ ${alert.metric} ${dir} ${Math.abs(alert.deltaPct)}% (now ${alert.currentValue}, baseline ${alert.baselineValue}).`;
}

export async function dispatchAlert(
  alert: Alert,
  plan: PlanId | undefined,
  recipient: AlertRecipient,
): Promise<string[]> {
  const allowed = PLAN_CHANNELS[plan ?? 'STARTER'];
  const sent: string[] = [];
  const summary = summarize(alert);
  const body = alert.cause
    ? `${summary}\n${alert.analysisSource === 'ai' ? 'AI suggestion (unverified)' : 'Rule-based observation'}: ${alert.cause}\nAction: ${alert.action ?? '—'}`
    : summary;

  const jobs: Promise<void>[] = [];

  if (allowed.includes('slack') && configured.slack) {
    jobs.push(
      postJson(env.alerts.slackWebhook!, { text: `*REVSENTRY* — ${body}` })
        .then(() => void sent.push('slack'))
        .catch(() => {}),
    );
  }

  if (allowed.includes('email') && configured.email && recipient.email) {
    jobs.push(
      sendEmail(recipient.email, `REVSENTRY alert: ${alert.metric}`, body)
        .then(() => void sent.push('email'))
        .catch(() => {}),
    );
  }

  if (allowed.includes('sms') && configured.sms && recipient.phone) {
    jobs.push(
      sendSms(recipient.phone, summary)
        .then(() => void sent.push('sms'))
        .catch(() => {}),
    );
  }

  await Promise.all(jobs);
  return sent;
}

async function postJson(url: string, payload: unknown): Promise<void> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`POST ${url} → ${res.status}`);
}

async function sendEmail(to: string, subject: string, text: string): Promise<void> {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.alerts.resendApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      // Non-null by construction: `configured.email` requires both the key and
      // the address, and it is what gates every call to this function.
      from: env.alerts.fromEmail!,
      to,
      subject,
      html: `<pre style="font-family:ui-monospace,monospace;font-size:14px">${escapeHtml(text)}</pre>`,
    }),
  });
  if (!res.ok) throw new Error(`Resend → ${res.status}`);
}

async function sendSms(to: string, body: string): Promise<void> {
  const { sid, token, from } = env.alerts.twilio;
  const auth = Buffer.from(`${sid}:${token}`).toString('base64');
  const form = new URLSearchParams({ From: from!, To: to, Body: body });
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: form.toString(),
  });
  if (!res.ok) throw new Error(`Twilio → ${res.status}`);
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c] as string));
}
