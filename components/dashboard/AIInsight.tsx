'use client';

import { INSIGHT } from '@/lib/constants';
import { TechnicalLabel } from '@/components/ui/TechnicalLabel';

type Insight = typeof INSIGHT;

/**
 * The AI insight card — cause, confidence meter, recommended action.
 * Presented like a premium AI operating system panel. Defaults to demo copy;
 * pass `insight` for live analysis.
 */
export function AIInsight({
  analyzing = false,
  insight = INSIGHT,
}: {
  analyzing?: boolean;
  insight?: Insight;
}) {
  const confidence = parseFloat(insight.confidence);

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
            {insight.confidence}
          </span>
        </div>
        <div className="relative h-1 w-full overflow-hidden rounded-full bg-bone/10">
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-ember to-ember-bright"
            style={{ width: `${confidence}%`, boxShadow: '0 0 12px rgba(255,106,0,0.6)' }}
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
