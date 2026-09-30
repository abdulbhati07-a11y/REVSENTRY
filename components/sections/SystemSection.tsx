'use client';

import { useWordReveal } from '@/hooks/useWordReveal';
import { RevealText } from '@/components/ui/RevealText';
import { TechnicalLabel } from '@/components/ui/TechnicalLabel';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { Dashboard } from '@/components/dashboard/Dashboard';

/**
 * SCENE 02 — THE SYSTEM. Reveal the real product UI. The dashboard is a full
 * DOM component (so it's crisp + interactive), floated in a glass frame over
 * the 3D world to feel spatially present.
 */
export function SystemSection() {
  const ref = useWordReveal<HTMLDivElement>();

  return (
    <section
      id="system"
      className="relative z-10 mx-auto w-full max-w-[1600px] px-5 py-28 sm:px-8"
    >
      <div ref={ref} className="mb-12 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div className="max-w-xl">
          <TechnicalLabel dot className="mb-5 text-ember-bright">
            THE SYSTEM · 03
          </TechnicalLabel>
          <h2 className="display text-huge text-bone">
            <RevealText text={'SEE THE\nWHOLE STORE.'} />
          </h2>
        </div>
        <p className="max-w-sm text-base leading-relaxed text-bone-soft">
          One live surface for every revenue signal — revenue, conversion,
          refunds and alerts, resolved into a single view you and your team can
          act on.
        </p>
      </div>

      <GlassPanel accent glow className="p-2 sm:p-3">
        <div className="h-[520px] w-full sm:h-[600px]">
          <Dashboard cinematicKPIs />
        </div>
      </GlassPanel>

      <div className="mt-4 flex items-center justify-between">
        <TechnicalLabel className="text-[0.5rem] text-bone-mute">
          REVSENTRY OS · BUILD 4.8.0
        </TechnicalLabel>
        <TechnicalLabel dot className="text-[0.5rem] text-bone-soft">
          LIVE ENVIRONMENT
        </TechnicalLabel>
      </div>
    </section>
  );
}
