'use client';

import { useWordReveal } from '@/hooks/useWordReveal';
import { RevealText } from '@/components/ui/RevealText';
import { TechnicalLabel } from '@/components/ui/TechnicalLabel';
import { MagneticButton } from '@/components/ui/MagneticButton';
import { BRAND } from '@/lib/constants';

/**
 * SCENE 09 — FINAL CTA. Everything minimal, near-pure-black (the rig has pushed
 * the device far into the distance as a tiny orange light). Brand + tagline +
 * the magnetic ENTER button.
 */
export function FinalCTA() {
  const ref = useWordReveal<HTMLDivElement>({ stagger: 0.12 });

  return (
    <section
      id="cta"
      className="relative z-10 flex min-h-screen flex-col items-center justify-center px-5 text-center"
    >
      <div ref={ref} className="flex flex-col items-center">
        <TechnicalLabel className="mb-8 text-bone-mute">{BRAND.label}</TechnicalLabel>
        <span className="display mb-6 text-2xl tracking-ultra text-bone sm:text-3xl">
          {BRAND.name}
        </span>
        <h2 className="display text-giant text-bone">
          <RevealText text={'NEVER MISS\nA DROP.'} />
        </h2>
        <div className="mt-14">
          <MagneticButton href="/signup" strength={0.5}>
            START FREE
          </MagneticButton>
        </div>
      </div>
    </section>
  );
}
