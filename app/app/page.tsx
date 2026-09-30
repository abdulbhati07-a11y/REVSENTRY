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
    fetch('/api/dashboard', { credentials: 'include' })
      .then((r) => r.json())
      .then((d: DashboardData) => {
        if (!alive) return;
        setData(d);
        // Live data changes the page height after ScrollTrigger already measured,
        // so re-measure on the next frame — otherwise scroll-linked reveals on
        // this page stay parked at their start state.
        requestAnimationFrame(() => ScrollTrigger.refresh());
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
              <SplitText text={storeName} immediate delay={0.2} />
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

          <RevealGroup
            variant="rise"
            immediate
            delay={0.45}
            stagger={0.07}
            className="flex flex-wrap gap-x-8 gap-y-3"
          >
            {statusLine.map((s) => (
              <div key={s.label} data-reveal-child className="flex flex-col">
                <span className="tech-label text-[0.5rem] text-bone-mute">{s.label}</span>
                <span className="mt-1 text-sm text-ember-bright">{s.value}</span>
              </div>
            ))}
          </RevealGroup>
        </div>

        {!live && (
          <Reveal variant="mask" className="mb-6">
            <ConnectShopify />
          </Reveal>
        )}

        {/* Main dashboard surface */}
        <CinematicAnalyzerReveal>
          <GlassPanel accent glow className="p-2 sm:p-3">
            <div className="h-[560px] w-full sm:h-[620px]">
              <Dashboard
                metrics={data?.metrics}
                statusLine={data?.statusLine}
                activity={data?.activity}
                brandName={storeName}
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
              <AIInsight insight={data?.insight} animate />
            </div>
          </GlassPanel>

          <GlassPanel data-reveal-card accent hover className="lg:col-span-7">
            <div className="p-6">
              <TechnicalLabel dot className="mb-5 text-ember-bright">
                RECENT ACTIVITY
              </TechnicalLabel>
              <ActivityFeed max={6} items={data?.activity} animate />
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
