'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowLeft } from 'lucide-react';
import { PageShell } from '@/components/ui/PageShell';
import { Reveal, RevealGroup } from '@/components/motion/Reveal';
import { SplitText } from '@/components/motion/SplitText';
import { CinematicAnalyzerReveal } from '@/components/motion/CinematicAnalyzerReveal';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { TechnicalLabel } from '@/components/ui/TechnicalLabel';
import { Dashboard } from '@/components/dashboard/Dashboard';
import { AIInsight } from '@/components/dashboard/AIInsight';
import { ActivityFeed } from '@/components/dashboard/ActivityFeed';
import { AutomationFlow } from '@/components/dashboard/AutomationFlow';
import { ConnectShopify } from '@/components/dashboard/ConnectShopify';

type DashboardData = {
  connected: boolean;
  hasData: boolean;
  live: boolean;
  storeName: string;
  metrics: { key: string; label: string; value: string; delta: string; trend: 'up' | 'down' }[];
  activity: { time: string; tag: string; text: string; tone: 'ok' | 'warn' }[];
  signal: { headline: string; metric: string; delta: string; chain: string[] };
  insight: {
    system: string;
    status: string;
    causeLabel: string;
    cause: string;
    confidenceLabel: string;
    confidence: string;
    actionLabel: string;
    action: string;
  };
  statusLine: { label: string; value: string }[];
  series: number[];
  lastSyncedAt?: string;
  syncError?: string;
  shopDomain?: string;
  charts?: { revenue: number[]; conversion: number[]; refunds: number[] };
};

/** How often the dashboard re-reads the store while it is on screen. */
const REFRESH_MS = 30_000;

/**
 * /app — the live product dashboard. Fetches /api/dashboard on mount: when the
 * viewer is signed in with a connected store it renders live Shopify-derived
 * metrics, detected signals and AI insight; otherwise it falls back to demo
 * data so the surface always renders. The visual surface is identical to the
 * landing SYSTEM section.
 *
 * Motion here is product-UI, not cinema: the KPIs count up, the velocity chart
 * draws itself, the activity log fills in and the confidence meter fills. No
 * parallax and no pinning - this is a page people read numbers off, so nothing
 * moves under the cursor while they do.
 */
export default function AppPage() {
  const [data, setData] = useState<DashboardData | null>(null);

  useEffect(() => {
    let alive = true;

    const load = () =>
      fetch('/api/dashboard', { credentials: 'include' })
        .then((r) => r.json())
        .then((d: DashboardData) => {
          if (!alive) return;
          setData(d);
          // Live data changes the page height after ScrollTrigger already
          // measured, so re-measure on the next frame — otherwise scroll-linked
          // reveals on this page stay parked at their start state.
          requestAnimationFrame(() => ScrollTrigger.refresh());
        })
        .catch(() => {});

    load();
    // Re-read on an interval so the figures on screen are the store's current
    // ones rather than whatever they were when the tab was opened.
    const id = window.setInterval(load, REFRESH_MS);

    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, []);

  // Nothing is invented while the first read is in flight: an absent reading
  // renders as an em-dash rather than a plausible-looking number.
  const connected = data?.connected ?? false;
  const hasData = data?.hasData ?? false;
  const storeName = data?.storeName ?? '—';
  const statusLine = data?.statusLine ?? [];
  const revenueDelta = data?.metrics.find((m) => m.key === 'revenue')?.delta;
  // The AI panel falls back to this while the first read is in flight, so it
  // never shows the landing page's illustrative analysis as if it were yours.
  const insight = data?.insight ?? {
    system: 'REVSENTRY AI',
    status: 'SYNCING',
    causeLabel: 'LIKELY CAUSE',
    cause: 'Reading your store…',
    confidenceLabel: 'CONFIDENCE',
    confidence: '—',
    actionLabel: 'RECOMMENDED ACTION',
    action: '—',
  };

  return (
    <PageShell showFooter={false} className="pb-24">
      <section className="mx-auto w-full max-w-[1600px] px-5 py-10 sm:px-8 md:py-14">
        {/* Page intro */}
        <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <Link
              href="/"
              className="mb-4 inline-flex items-center gap-2 text-sm text-bone-mute transition-colors hover:text-bone"
              data-cursor="expand"
            >
              <ArrowLeft size={14} /> Back to site
            </Link>
            <h1 className="display text-4xl leading-tight text-bone sm:text-5xl">
              <SplitText text={storeName} immediate delay={0.2} drop />
            </h1>
            <div className="mt-3 flex items-center gap-4">
              <TechnicalLabel dot className="text-ember-bright">
                {!data
                  ? 'SYNCING'
                  : !connected
                    ? 'SAMPLE DATA · CONNECT YOUR STORE'
                    : hasData
                    ? data.live ? 'RECENT SYNC · COMPLETE DAYS' : 'HISTORY · SYNC REQUIRED'
                    : 'AWAITING A SUCCESSFUL SYNC'}
              </TechnicalLabel>
              <Link
                href="/alerts"
                className="tech-label text-bone-mute transition-colors hover:text-bone"
                data-cursor="expand"
              >
                ALERT HISTORY
              </Link>
              <Link
                href="/account"
                className="tech-label text-bone-mute transition-colors hover:text-bone"
                data-cursor="expand"
              >
                ACCOUNT
              </Link>
            </div>
          </div>

          <RevealGroup
            variant="rise"
            immediate
            delay={0.45}
            stagger={0.07}
            className="flex flex-wrap gap-x-8 gap-y-3"
          >
            {statusLine.map((s) => (
              <div key={s.label} data-reveal-child className="flex flex-col">
                <span className="tech-label text-bone-mute">{s.label}</span>
                <span className="mt-1 text-sm text-ember-bright">{s.value}</span>
              </div>
            ))}
          </RevealGroup>
        </div>

        {/* Only for a genuinely unlinked account. A connected store with no
            history yet is a different state and gets its empty state instead. */}
        {data && !connected && (
          <Reveal variant="mask" className="mb-6">
            <ConnectShopify />
          </Reveal>
        )}

        {/* Main dashboard surface */}
        {connected && (
          <div role={data?.syncError ? 'alert' : undefined} className="mb-5 rounded-lg border border-bone/10 p-4 text-sm leading-relaxed text-bone-soft">
            <p>Last successful sync: {data?.lastSyncedAt ? new Date(data.lastSyncedAt).toLocaleString() : 'Not verified'}.</p>
            {data?.shopDomain && <a className="inline-block py-2 text-ember-bright underline" href={`/api/shopify/install?shop=${encodeURIComponent(data.shopDomain)}`}>Reconnect Shopify</a>}
            {data?.syncError && <p>Sync failed: {data.syncError}</p>}
            <p>Completed reporting days only. GA4 purchase conversion and Meta spend require their own connections; — means unavailable. Net order value includes tax and shipping, less successful refunds dated in the period, and is not Shopify’s net-sales or cash-flow report. Refund coverage is limited to orders Shopify permits this app to read. Thirty-day deltas require a full previous thirty-day period.</p>
          </div>
        )}
        <CinematicAnalyzerReveal>
          <GlassPanel accent glow className="p-2 sm:p-3">
            <div className="h-[560px] w-full sm:h-[620px]">
              <Dashboard
                metrics={data?.metrics ?? []}
                statusLine={data?.statusLine ?? []}
                activity={data?.activity ?? []}
                brandName={storeName}
                /*
                 * A linked store is plotted from its own data — including the
                 * honest case where that data is "none yet". An unlinked account
                 * keeps the sample dashboard, chart and all, because that is the
                 * tour a new customer is here to see.
                 */
                series={connected ? data?.series ?? [] : undefined}
                charts={connected ? data?.charts : undefined}
                chartLabel={connected ? 'NET ORDER VALUE · 30D' : undefined}
                chartDelta={connected ? (hasData ? revenueDelta : '—') : undefined}
                animate
                interactive
              />
            </div>
          </GlassPanel>
        </CinematicAnalyzerReveal>

        {/* Insight + activity */}
        <RevealGroup
          variant="rise"
          childSelector="[data-reveal-card]"
          stagger={0.12}
          className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12"
        >
          <GlassPanel data-reveal-card accent glow hover className="lg:col-span-5">
            <div className="p-6">
              <AIInsight insight={insight} animate />
            </div>
          </GlassPanel>

          <GlassPanel data-reveal-card accent hover className="lg:col-span-7">
            <div className="p-6">
              <TechnicalLabel dot className="mb-5 text-ember-bright">
                RECENT ACTIVITY
              </TechnicalLabel>
              <ActivityFeed max={6} items={data?.activity ?? []} animate />
            </div>
          </GlassPanel>
        </RevealGroup>

        {/* Alert pipeline */}
        <Reveal variant="fade" className="mt-14" start="top 88%">
          <TechnicalLabel dot className="mb-8 text-ember-bright">
            ALERT PIPELINE · LIVE
          </TechnicalLabel>
          <AutomationFlow revealOnScroll={false} />
        </Reveal>
      </section>
    </PageShell>
  );
}
