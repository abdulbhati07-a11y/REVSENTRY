'use client';

import { useWordReveal } from '@/hooks/useWordReveal';
import { RevealText } from '@/components/ui/RevealText';
import { TechnicalLabel } from '@/components/ui/TechnicalLabel';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { AIInsight } from '@/components/dashboard/AIInsight';
import { SignalGraph } from '@/components/dashboard/SignalGraph';
import { SIGNAL } from '@/lib/constants';

/**
 * SCENE 03 + 04 — SIGNAL DETECTION and AI INSIGHT. Zoom into a single signal,
 * trace its causal chain, then surface the AI's resolved analysis.
 */
export function IntelligenceSection() {
  const ref = useWordReveal<HTMLDivElement>();

  return (
    <section
      id="intelligence"
      className="relative z-10 mx-auto w-full max-w-[1600px] px-5 py-28 sm:px-8"
    >
      <div ref={ref} className="mb-12 max-w-2xl">
        <TechnicalLabel dot className="mb-5 text-ember-bright">
          INTELLIGENCE · 04 / 05
        </TechnicalLabel>
        <h2 className="display text-huge text-bone">
          <RevealText text={'SEE THE SIGNAL.\nKNOW THE CAUSE.'} />
        </h2>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Detection panel */}
        <GlassPanel accent className="lg:col-span-7">
          <div className="flex flex-col p-6">
            <div className="flex items-center justify-between">
              <TechnicalLabel dot className="text-ember-bright">
                {SIGNAL.headline}
              </TechnicalLabel>
              <span className="tech-label text-[0.55rem] text-bone-mute">09:42:07</span>
            </div>

            <div className="mt-6 flex items-end justify-between">
              <div>
                <span className="tech-label text-bone-mute">{SIGNAL.metric}</span>
                <div className="mt-2 display text-5xl text-bone">
                  <span className="ember-text">{SIGNAL.delta}</span>
                </div>
              </div>
              <div className="h-24 w-1/2">
                <SignalGraph seed={23} height={96} />
              </div>
            </div>

            {/* causal chain */}
            <div className="mt-8 border-t border-bone/[0.06] pt-6">
              <TechnicalLabel className="mb-4 text-bone-mute">CAUSAL TRACE</TechnicalLabel>
              <div className="flex flex-col gap-0">
                {SIGNAL.chain.map((node, i) => (
                  <div key={node} className="flex flex-col">
                    <div className="flex items-center gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-ember/40 text-[0.55rem] tabular-nums text-ember-bright">
                        {i + 1}
                      </span>
                      <span className="display text-sm tracking-wider2 text-bone">{node}</span>
                      <span className="ml-auto tech-label text-[0.5rem] text-bone-mute">
                        {i === SIGNAL.chain.length - 1 ? 'IMPACT' : 'TRACING'}
                      </span>
                    </div>
                    {i < SIGNAL.chain.length - 1 && (
                      <span className="my-1 ml-[11px] h-4 w-px bg-gradient-to-b from-ember/60 to-ember/10" />
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </GlassPanel>

        {/* AI insight */}
        <GlassPanel accent glow className="lg:col-span-5">
          <div className="p-6">
            <AIInsight analyzing />
          </div>
        </GlassPanel>
      </div>
    </section>
  );
}
