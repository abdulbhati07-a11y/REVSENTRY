'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { PageShell } from '@/components/ui/PageShell';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { TechnicalLabel } from '@/components/ui/TechnicalLabel';
import { Dashboard } from '@/components/dashboard/Dashboard';
import { AIInsight } from '@/components/dashboard/AIInsight';
import { ActivityFeed } from '@/components/dashboard/ActivityFeed';
import { AutomationFlow } from '@/components/dashboard/AutomationFlow';
import { ConnectShopify } from '@/components/dashboard/ConnectShopify';
import { STATUS_LINE } from '@/lib/constants';

type DashboardData = {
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
};

/**
 * /app — the live product dashboard. Fetches /api/dashboard on mount: when the
 * viewer is signed in with a connected store it renders live Shopify-derived
 * metrics, detected signals and AI insight; otherwise it falls back to demo
 * data so the surface always renders. The visual surface is identical to the
 * landing SYSTEM section.
 */
export default function AppPage() {
  const [data, setData] = useState<DashboardData | null>(null);

  useEffect(() => {
    let alive = true;
    fetch('/api/dashboard', { credentials: 'include' })
      .then((r) => r.json())
      .then((d: DashboardData) => {
        if (alive) setData(d);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const statusLine = data?.statusLine ?? STATUS_LINE;
  const storeName = data?.storeName ?? 'Aero Supply Co.';
  const live = data?.live ?? false;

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
              {storeName}
            </h1>
            <div className="mt-3 flex items-center gap-4">
              <TechnicalLabel dot className="text-ember-bright">
                {live ? 'LIVE · SHOPIFY CONNECTED' : 'DEMO · SAMPLE DATA'}
              </TechnicalLabel>
              <Link
                href="/alerts"
                className="tech-label text-[0.55rem] text-bone-mute transition-colors hover:text-bone"
                data-cursor="expand"
              >
                ALERT HISTORY
              </Link>
              <Link
                href="/account"
                className="tech-label text-[0.55rem] text-bone-mute transition-colors hover:text-bone"
                data-cursor="expand"
              >
                ACCOUNT
              </Link>
            </div>
          </div>

          <div className="flex flex-wrap gap-x-8 gap-y-3">
            {statusLine.map((s) => (
              <div key={s.label} className="flex flex-col">
                <span className="tech-label text-[0.5rem] text-bone-mute">{s.label}</span>
                <span className="mt-1 text-sm text-ember-bright">{s.value}</span>
              </div>
            ))}
          </div>
        </div>

        {!live && (
          <div className="mb-6">
            <ConnectShopify />
          </div>
        )}

        {/* Main dashboard surface */}
        <GlassPanel accent glow className="p-2 sm:p-3">
          <div className="h-[560px] w-full sm:h-[620px]">
            <Dashboard
              metrics={data?.metrics}
              statusLine={data?.statusLine}
              activity={data?.activity}
              brandName={storeName}
            />
          </div>
        </GlassPanel>

        {/* Insight + activity */}
        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
          <GlassPanel accent glow className="lg:col-span-5">
            <div className="p-6">
              <AIInsight insight={data?.insight} />
            </div>
          </GlassPanel>

          <GlassPanel accent className="lg:col-span-7">
            <div className="p-6">
              <TechnicalLabel dot className="mb-5 text-ember-bright">
                RECENT ACTIVITY
              </TechnicalLabel>
              <ActivityFeed max={6} items={data?.activity} />
            </div>
          </GlassPanel>
        </div>

        {/* Alert pipeline */}
        <div className="mt-14">
          <TechnicalLabel dot className="mb-8 text-ember-bright">
            ALERT PIPELINE · LIVE
          </TechnicalLabel>
          <AutomationFlow />
        </div>
      </section>
    </PageShell>
  );
}
