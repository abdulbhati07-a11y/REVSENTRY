'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { PageShell } from '@/components/ui/PageShell';
import { Reveal } from '@/components/motion/Reveal';
import { ScrollRail } from '@/components/motion/ScrollRail';
import { SplitText } from '@/components/motion/SplitText';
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
  analysisSource?: 'ai' | 'rules';
};

const SEV: Record<string, string> = {
  info: 'text-bone-soft border-bone/20',
  warn: 'text-ember-bright border-ember/30',
  critical: 'text-ember-bright border-ember/60',
};

/**
 * /alerts - the alert log, composed as a timeline: an ember spine draws down the
 * gutter as you read and each entry slides in off it, newest first. Critical
 * severities keep a slow pulse so the eye finds them without scanning.
 *
 * Rows mount only once the fetch resolves, so each row owns its own reveal (an
 * index delay gives the cascade) rather than one group trigger that would have
 * measured an empty list.
 */
export default function AlertsPage() {
  const router = useRouter();
  const [alerts, setAlerts] = useState<AlertRow[] | null>(null);
  const [connected, setConnected] = useState(true);
  // Optimistic until the server says otherwise: a paywall is never invented out
  // of a missing field, so an older response shape renders exactly as before.
  const [entitled, setEntitled] = useState(true);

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
      .then((d: { alerts: AlertRow[]; connected: boolean; entitled?: boolean } | null) => {
        if (!alive || !d) return;
        setAlerts(d.alerts);
        setConnected(d.connected);
        setEntitled(d.entitled !== false);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [router]);

  // Monitoring runs only for an entitled account (see /api/alerts). Said out
  // loud rather than shown as an empty log: "no alerts yet" and "not looking"
  // are different facts, and only one of them is true here.
  const paused = !entitled && connected;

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

        <h1 className="display text-4xl leading-tight text-bone sm:text-5xl">
          <SplitText text="Alert History" immediate delay={0.18} drop />
        </h1>
        <Reveal variant="fade" immediate delay={0.5}>
          <TechnicalLabel dot className="mt-3 text-ember-bright">
            EVERY DROP · EVERY CAUSE · EVERY FIX
          </TechnicalLabel>
        </Reveal>

        <div className="relative mt-10 flex flex-col gap-4">
          {/* The timeline spine, drawn by the scroll. */}
          {!!alerts?.length && (
            <ScrollRail className="absolute -left-4 top-3 hidden h-[calc(100%-1.5rem)] sm:block" />
          )}
          {alerts === null && (
            <p className="text-sm text-bone-mute">Loading…</p>
          )}

          {/* Newest state, and deliberately checked before the empty log: the
              server returns no alerts for a paused account, so without this the
              panel below would claim REVSENTRY is watching when it is not. */}
          {paused && (
            <GlassPanel accent className="p-8 text-center">
              <p className="text-sm text-bone-soft">
                Monitoring is paused — this account has no active plan, so REVSENTRY
                is not sweeping this store and no new drops are being detected or
                alerted. Resubscribe and detection resumes on the next sweep.
              </p>
              <Link
                href="/pricing"
                className="mt-4 inline-flex text-sm text-ember-bright hover:text-ember-bright"
                data-cursor="expand"
              >
                See plans →
              </Link>
            </GlassPanel>
          )}

          {alerts !== null && alerts.length === 0 && !paused && (
            <GlassPanel accent className="p-8 text-center">
              <p className="text-sm text-bone-soft">
                {connected
                  ? 'No alerts yet — REVSENTRY is watching. Drops will appear here the moment they start.'
                  : 'No store connected. Connect Shopify from the dashboard to arm detection.'}
              </p>
              <Link
                href="/app"
                className="mt-4 inline-flex text-sm text-ember-bright hover:text-ember-bright"
                data-cursor="expand"
              >
                Go to dashboard →
              </Link>
            </GlassPanel>
          )}

          {alerts?.map((a, i) => (
            <Reveal
              key={a.id}
              // Entries unfurl off the spine on the left.
              variant="slide-left"
              // Cap the cascade so a long history does not crawl in.
              delay={Math.min(i, 6) * 0.06}
              start="top 90%"
            >
              <GlassPanel accent hover sheen className="relative p-5">
                {/* Node on the spine, level with the entry. */}
                <span
                  className="absolute -left-[1.15rem] top-6 hidden h-1.5 w-1.5 rounded-full bg-ember/70 sm:block"
                  aria-hidden
                />
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-3">
                      <span
                        className={cn(
                          'tech-label inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5',
                          SEV[a.severity] ?? SEV.info,
                        )}
                      >
                        {a.severity === 'critical' && (
                          <span
                            className="h-1 w-1 rounded-full bg-ember animate-ember-pulse"
                            aria-hidden
                          />
                        )}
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
                        <span className="text-ember-bright">INVESTIGATE · </span>
                        {a.action}
                      </p>
                    )}
                  </div>
                  <div className="shrink-0 text-right">
                    <span className="tech-label block text-bone-mute">
                      {new Date(a.createdAt).toLocaleDateString()}
                    </span>
                    <span className="text-[0.7rem] text-ember-bright">{a.analysisSource === 'ai' ? 'AI suggestion' : 'Rule-based'} · unverified cause</span>
                  </div>
                </div>
                {a.channelsSent.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2 border-t border-bone/[0.06] pt-3">
                    {a.channelsSent.map((c) => (
                      <span
                        key={c}
                        className="tech-label text-bone-mute"
                      >
                        SENT · {c.toUpperCase()}
                      </span>
                    ))}
                  </div>
                )}
              </GlassPanel>
            </Reveal>
          ))}
        </div>
      </section>
    </PageShell>
  );
}
