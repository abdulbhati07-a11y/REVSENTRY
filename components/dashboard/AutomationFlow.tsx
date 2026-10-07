'use client';

import { useRef, useEffect } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { AUTOMATION_FLOW } from '@/lib/constants';
import { cn } from '@/lib/utils';

gsap.registerPlugin(ScrollTrigger);

/**
 * The SIGNAL → ANALYSIS → DECISION → AUTOMATION → RESULT pipeline.
 * Each stage lights up sequentially, driven by a scroll trigger on the wrapper.
 *
 * `revealOnScroll` exists for surfaces that are not part of the scroll
 * narrative (the /app dashboard, where the panel sits below async-loaded
 * content). There the scroll trigger could never complete its range, leaving
 * stages parked at the unlit 55% opacity — so those callers render the pipeline
 * already lit. The landing timeline is untouched.
 *
 * The row layout starts at `lg`, not `md`. Five stages and four connectors need
 * about 850px once each stage box has to hold its own label, and `md` only hands
 * them 704 — at which the flex children's `min-width: auto` stops them shrinking
 * below their min-content width and the row spills 120px past the section, where
 * the body's `overflow-x: hidden` silently clips it. `lg` is the first breakpoint
 * with room, so 768–1023 keeps the stacked column it always had, unclipped.
 */
export function AutomationFlow({
  vertical = false,
  revealOnScroll = true,
}: {
  vertical?: boolean;
  revealOnScroll?: boolean;
}) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const stages = root.querySelectorAll<HTMLElement>('[data-stage]');
    const connectors = root.querySelectorAll<HTMLElement>('[data-connector]');

    if (!revealOnScroll) {
      gsap.set(stages, { opacity: 1 });
      gsap.set(root.querySelectorAll('[data-glow]'), { opacity: 1 });
      gsap.set(connectors, { scaleX: 1, scaleY: 1 });
      return;
    }

    const ctx = gsap.context(() => {
      // 0.55 is the floor at which the stage labels still clear 4.5:1 on ink.
      // The sequential light-up below — timing, easing, stagger, scrub range — is
      // untouched; only the unlit end of the ramp was too dark to read.
      gsap.set(stages, { opacity: 0.55 });
      gsap.set(connectors, { scaleX: vertical ? 1 : 0, scaleY: vertical ? 0 : 1, transformOrigin: '0% 0%' });

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: root,
          start: 'top 75%',
          end: 'bottom 60%',
          scrub: 0.8,
        },
      });

      stages.forEach((stage, i) => {
        tl.to(stage, { opacity: 1, duration: 0.4 }, i * 0.4);
        const glow = stage.querySelector('[data-glow]');
        if (glow) tl.to(glow, { opacity: 1, duration: 0.3 }, i * 0.4);
        if (connectors[i]) {
          tl.to(
            connectors[i],
            { scaleX: 1, scaleY: 1, duration: 0.35 },
            i * 0.4 + 0.2,
          );
        }
      });
    }, root);

    return () => ctx.revert();
  }, [vertical, revealOnScroll]);

  return (
    <div
      ref={rootRef}
      className={cn(
        'flex w-full',
        vertical ? 'flex-col gap-0' : 'flex-col gap-4 lg:flex-row lg:items-stretch',
      )}
    >
      {AUTOMATION_FLOW.map((stage, i) => (
        <div
          key={stage.key}
          className={cn('flex', vertical ? 'flex-col' : 'flex-1 flex-col lg:flex-row lg:items-center')}
        >
          <div
            data-stage
            className="relative flex-1 overflow-hidden rounded-md border border-bone/[0.07] bg-bone/[0.015] p-4"
          >
            <span
              data-glow
              className="pointer-events-none absolute inset-0 opacity-0"
              style={{
                background:
                  'radial-gradient(120% 80% at 0% 0%, rgb(var(--ember-rgb) / 0.12), transparent 60%)',
              }}
            />
            <div className="relative flex items-center gap-3">
              <span className="display text-[0.6rem] tabular-nums text-ember-bright">
                0{i + 1}
              </span>
              <div className="flex flex-col">
                <span className="display text-sm tracking-wider2 text-bone">
                  {stage.label}
                </span>
                <span className="tech-label mt-1 text-[0.55rem] text-bone-mute">
                  {stage.meta}
                </span>
              </div>
            </div>
          </div>

          {i < AUTOMATION_FLOW.length - 1 && (
            <div
              className={cn(
                'flex items-center justify-center',
                vertical ? 'h-6 w-full' : 'h-6 w-full lg:h-auto lg:w-8',
              )}
            >
              <span
                data-connector
                className={cn(
                  'bg-gradient-to-r from-ember/60 to-ember-bright/60',
                  vertical ? 'h-full w-px' : 'h-px w-full md:w-full',
                )}
                style={{ boxShadow: '0 0 8px rgb(var(--ember-rgb) / 0.5)' }}
              />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
