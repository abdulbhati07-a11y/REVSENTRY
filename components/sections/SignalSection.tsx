'use client';

import { useWordReveal } from '@/hooks/useWordReveal';
import { RevealText, SectionShell } from '@/components/ui/RevealText';
import { TechnicalLabel } from '@/components/ui/TechnicalLabel';
import { STATUS_LINE } from '@/lib/constants';

/**
 * SCENE 01 — THE SIGNAL. The 3D signal network forms behind this copy.
 * Sparse text + a thin technical status strip that echoes the environment.
 */
export function SignalSection() {
  const ref = useWordReveal<HTMLDivElement>();

  return (
    <SectionShell id="signal">
      <div ref={ref} className="ml-auto max-w-2xl text-right">
        <TechnicalLabel dot className="mb-6 justify-end text-ember-bright">
          SIGNAL LAYER · 02
        </TechnicalLabel>
        <h2 className="display text-huge text-bone">
          <RevealText text={'EVERY SALE\nLEAVES A SIGNAL.'} />
        </h2>
        <p className="ml-auto mt-8 max-w-md text-base leading-relaxed text-bone-soft">
          REVSENTRY listens across your whole store — traffic, product pages,
          checkout, refunds and ad spend — capturing the faint dips that precede
          every revenue drop, then binding them into one live field of awareness.
        </p>
      </div>

      {/* technical status strip — foreground metadata */}
      <div className="mt-20 grid grid-cols-2 gap-px overflow-hidden rounded-md border border-bone/[0.06] sm:grid-cols-4">
        {STATUS_LINE.map((s) => (
          <div key={s.label} className="bg-bone/[0.015] p-4">
            <TechnicalLabel className="text-[0.5rem] text-bone-mute">
              {s.label}
            </TechnicalLabel>
            <div className="mt-2 text-sm text-ember-bright">{s.value}</div>
          </div>
        ))}
      </div>
    </SectionShell>
  );
}
