'use client';

import { useWordReveal } from '@/hooks/useWordReveal';
import { RevealText } from '@/components/ui/RevealText';
import { TechnicalLabel } from '@/components/ui/TechnicalLabel';
import { AutomationFlow } from '@/components/dashboard/AutomationFlow';

/**
 * SCENE 06 — AUTOMATION. The system responds: SIGNAL → ANALYSIS → DECISION →
 * AUTOMATION → RESULT, each stage lighting up on scroll.
 */
export function AutomationSection() {
  const ref = useWordReveal<HTMLDivElement>();

  return (
    <section
      id="automation"
      className="relative z-10 mx-auto flex min-h-screen w-full max-w-[1600px] flex-col justify-center px-5 py-28 sm:px-8"
    >
      <div ref={ref} className="mb-14 max-w-2xl">
        <TechnicalLabel dot className="mb-5 text-ember-bright">
          AUTOMATION · 07
        </TechnicalLabel>
        <h2 className="display text-huge text-bone">
          <RevealText text={'DROPS\nBECOME ALERTS.'} />
        </h2>
        <p className="mt-8 max-w-md text-base leading-relaxed text-bone-soft">
          When a drop resolves, REVSENTRY acts. Detection flows into cause
          analysis, revenue-impact scoring, and an instant Slack + email alert —
          closing the loop before the drop costs you sales.
        </p>
      </div>

      <AutomationFlow />
    </section>
  );
}
