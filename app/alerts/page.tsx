'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { PageShell } from '@/components/ui/PageShell';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { TechnicalLabel } from '@/components/ui/TechnicalLabel';
import { cn } from '@/lib/utils';

type AlertRow = {
  id: string;
  createdAt: string;
  metric: string;
  deltaPct: number;
  severity: 'info' | 'warn' | 'critical';
  cause: string | null;
  confidence: number | null;
  action: string | null;
  channelsSent: string[];
};

const SEV: Record<string, string> = {
  info: 'text-bone-soft border-bone/20',
  warn: 'text-ember-bright border-ember/30',
  critical: 'text-ember-bright border-ember/60',
};

export default function AlertsPage() {
  const router = useRouter();
  const [alerts, setAlerts] = useState<AlertRow[] | null>(null);
  const [connected, setConnected] = useState(true);

  useEffect(() => {
    let alive = true;
    fetch('/api/alerts', { credentials: 'include' })
      .then((r) => {
        if (r.status === 401) {
          router.replace('/login');
          return null;
        }
        return r.json();
      })
      .then((d: { alerts: AlertRow[]; connected: boolean } | null) => {
        if (!alive || !d) return;
        setAlerts(d.alerts);
        setConnected(d.connected);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [router]);

  return (
    <PageShell showFooter={false} className="pb-24">
      <section className="mx-auto w-full max-w-4xl px-5 py-12 sm:px-8 md:py-16">
        <Link
          href="/app"
          className="mb-6 inline-flex items-center gap-2 text-sm text-bone-mute transition-colors hover:text-bone"
          data-cursor="expand"
        >
          <ArrowLeft size={14} /> Back to dashboard
        </Link>

        <h1 className="display text-4xl leading-tight text-bone sm:text-5xl">Alert History</h1>
        <TechnicalLabel dot className="mt-3 text-ember-bright">
          EVERY DROP · EVERY CAUSE · EVERY FIX
        </TechnicalLabel>

        <div className="mt-10 flex flex-col gap-4">
          {alerts === null && (
            <p className="text-sm text-bone-mute">Loading…</p>
          )}

          {alerts !== null && alerts.length === 0 && (
            <GlassPanel accent className="p-8 text-center">
              <p className="text-sm text-bone-soft">
                {connected
                  ? 'No alerts yet — REVSENTRY is watching. Drops will appear here the moment they start.'
                  : 'No store connected. Connect Shopify from the dashboard to arm detection.'}
              </p>
              <Link
                href="/app"
                className="mt-4 inline-flex text-sm text-ember-bright hover:text-ember"
                data-cursor="expand"
              >
                Go to dashboard →
              </Link>
            </GlassPanel>
          )}

          {alerts?.map((a) => (
            <GlassPanel key={a.id} accent className="p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-3">
                    <span
                      className={cn(
                        'tech-label rounded-full border px-2.5 py-0.5 text-[0.5rem]',
                        SEV[a.severity] ?? SEV.info,
                      )}
                    >
                      {a.severity.toUpperCase()}
                    </span>
                    <span className="display text-sm text-bone">{a.metric}</span>
                    <span className="text-sm tabular-nums text-ember-bright">
                      {a.deltaPct > 0 ? '+' : ''}
                      {a.deltaPct}%
                    </span>
                  </div>
                  {a.cause && (
                    <p className="mt-2 text-sm leading-relaxed text-bone-soft">{a.cause}</p>
                  )}
                  {a.action && (
                    <p className="mt-1.5 text-[0.82rem] leading-relaxed text-bone-mute">
                      <span className="text-ember-bright">FIX · </span>
                      {a.action}
                    </p>
                  )}
                </div>
                <div className="shrink-0 text-right">
                  <span className="tech-label block text-[0.5rem] text-bone-mute">
                    {new Date(a.createdAt).toLocaleDateString()}
                  </span>
                  {a.confidence !== null && (
                    <span className="text-[0.7rem] text-ember-bright">{a.confidence}% conf.</span>
                  )}
                </div>
              </div>
              {a.channelsSent.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2 border-t border-bone/[0.06] pt-3">
                  {a.channelsSent.map((c) => (
                    <span
                      key={c}
                      className="tech-label text-[0.5rem] text-bone-mute"
                    >
                      SENT · {c.toUpperCase()}
                    </span>
                  ))}
                </div>
              )}
            </GlassPanel>
          ))}
        </div>
      </section>
    </PageShell>
  );
}
