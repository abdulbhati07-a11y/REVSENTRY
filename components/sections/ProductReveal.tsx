'use client';

import { useWordReveal } from '@/hooks/useWordReveal';
import { RevealText, SectionShell } from '@/components/ui/RevealText';
import { TechnicalLabel } from '@/components/ui/TechnicalLabel';

/**
 * SCENE 07 — THE PRODUCT REVEAL. Camera pulls back (handled by the rig) and the
 * device returns, larger and more dramatic. DOM stays minimal — three lines.
 */
export function ProductReveal() {
  const ref = useWordReveal<HTMLDivElement>({ stagger: 0.14 });

  return (
    <SectionShell id="reveal" className="items-center text-center">
      <div ref={ref} className="mx-auto flex flex-col items-center">
        <TechnicalLabel dot className="mb-8 text-ember-bright">
          THE PLATFORM · 08
        </TechnicalLabel>
        <h2 className="display text-giant text-bone">
          <RevealText text={'ONE STORE.\nEVERY SIGNAL.\nZERO BLIND SPOTS.'} />
        </h2>
      </div>
    </SectionShell>
  );
}
