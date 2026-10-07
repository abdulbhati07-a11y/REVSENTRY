'use client';

import { useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { EASE } from '@/lib/animations';
import { useIsomorphicLayoutEffect } from '@/hooks/useIsomorphicLayoutEffect';
import { INSIGHT } from '@/lib/constants';
import { TechnicalLabel } from '@/components/ui/TechnicalLabel';
import { CountUp } from '@/components/motion/CountUp';

if (typeof window !== 'undefined') gsap.registerPlugin(ScrollTrigger);

type Insight = typeof INSIGHT;

/**
 * The AI insight card — cause, confidence meter, recommended action.
 * Presented like a premium AI operating system panel. Defaults to demo copy;
 * pass `insight` for live analysis.
 *
 * `animate` fills the confidence meter from zero and counts the percentage up
 * with it. Opt-in, so the landing page's copy of this card stays a still frame.
 */
export function AIInsight({
  analyzing = false,
  insight = INSIGHT,
  animate = false,
}: {
  analyzing?: boolean;
  insight?: Insight;
  animate?: boolean;
}) {
  const confidence = parseFloat(insight.confidence);
  const barRef = useRef<HTMLDivElement>(null);

  useIsomorphicLayoutEffect(() => {
    const el = barRef.current;
    if (!el || !animate) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { scaleX: 0 },
        {
          scaleX: 1,
          duration: 1.5,
          ease: EASE.cinematic,
          scrollTrigger: { trigger: el, start: 'top 94%' },
        },
      );
    }, el);

    return () => ctx.revert();
  }, [animate, confidence]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <TechnicalLabel dot className="text-ember-bright">
          {insight.system}
        </TechnicalLabel>
        <span className="tech-label text-[0.55rem] text-bone-mute">
          {analyzing ? insight.status : 'RESOLVED'}
          {analyzing && <span className="animate-blink">…</span>}
        </span>
      </div>

      <div>
        <span className="tech-label text-bone-mute">{insight.causeLabel}</span>
        <p className="mt-1.5 text-sm leading-relaxed text-bone sm:text-[0.95rem]">
          {insight.cause}
        </p>
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <span className="tech-label text-bone-mute">{insight.confidenceLabel}</span>
          <span className="display text-sm tabular-nums text-ember-bright">
            {animate ? <CountUp value={insight.confidence} duration={1.5} /> : insight.confidence}
          </span>
        </div>
        <div className="relative h-1 w-full overflow-hidden rounded-full bg-bone/10">
          <div
            ref={barRef}
            className="absolute inset-y-0 left-0 origin-left rounded-full bg-gradient-to-r from-ember to-ember-bright"
            style={{ width: `${confidence}%`, boxShadow: '0 0 12px rgb(var(--ember-rgb) / 0.6)' }}
          />
        </div>
      </div>

      <div className="rounded-md border border-ember/20 bg-ember/[0.04] p-3">
        <span className="tech-label text-ember-bright">{insight.actionLabel}</span>
        <p className="mt-1.5 text-[0.82rem] leading-relaxed text-bone-soft">
          {insight.action}
        </p>
      </div>
    </div>
  );
}
