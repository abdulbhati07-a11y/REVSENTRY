'use client';

import { useScrollProgress } from '@/hooks/useScrollProgress';
import { SCENES } from '@/lib/constants';
import { clamp } from '@/lib/utils';

/**
 * Minimal technical scroll indicator, fixed to the right edge.
 * Shows the current scene number over the total, with a glowing progress line.
 */
export function ScrollProgress() {
  const progress = useScrollProgress();
  const total = SCENES.length;
  const activeIdx = clamp(Math.floor(progress * total), 0, total - 1);
  const active = SCENES[activeIdx];

  return (
    <div className="pointer-events-none fixed right-6 top-1/2 z-40 hidden -translate-y-1/2 flex-col items-center gap-4 md:flex">
      <span className="tech-label text-bone/70">{active.index}</span>
      <div className="relative h-40 w-px overflow-hidden bg-bone/10">
        <div
          className="absolute inset-x-0 top-0 bg-gradient-to-b from-ember-bright to-ember"
          style={{
            height: `${clamp(progress) * 100}%`,
            boxShadow: '0 0 12px rgb(var(--ember-rgb) / 0.7)',
          }}
        />
      </div>
      <span className="tech-label text-bone-soft">
        {String(total).padStart(2, '0')}
      </span>
      <span
        className="tech-label rotate-180 text-[0.55rem] text-ember-bright"
        style={{ writingMode: 'vertical-rl' }}
      >
        {active.name}
      </span>
    </div>
  );
}
