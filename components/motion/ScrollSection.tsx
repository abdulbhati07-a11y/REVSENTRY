'use client';

import { useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { EASE, SCRUB } from '@/lib/animations';
import { useIsomorphicLayoutEffect } from '@/hooks/useIsomorphicLayoutEffect';
import { cn } from '@/lib/utils';

if (typeof window !== 'undefined') gsap.registerPlugin(ScrollTrigger);

interface ScrollSectionProps {
  children: React.ReactNode;
  className?: string;
  id?: string;
  /**
   * Hold the section still while its content advances. Used only where the
   * section is telling a sequence — pinning a page that has nothing to reveal
   * just makes it feel stuck.
   */
  pin?: boolean;
  /** Scroll distance consumed while pinned. */
  length?: string;
  /**
   * Advance `[data-step]` descendants one at a time as the section progresses.
   * Steps stay legible throughout; the inactive ones simply recede.
   */
  steps?: boolean;
  /** Also expose progress as the `--progress` custom property on the root. */
  exposeProgress?: boolean;
}

/**
 * A scroll-driven section: optional pin, optional stepped narrative, and a
 * `--progress` custom property other elements can hang off.
 *
 * Pinning is skipped on narrow screens and under reduced motion, where the
 * section degrades to an ordinary block of content in document order.
 */
export function ScrollSection({
  children,
  className,
  id,
  pin = false,
  length = '+=150%',
  steps = false,
  exposeProgress = false,
}: ScrollSectionProps) {
  const ref = useRef<HTMLElement>(null);

  useIsomorphicLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const narrow = window.matchMedia('(max-width: 1023px)').matches;
    const shouldPin = pin && !narrow;
    const stepEls = steps
      ? Array.from(el.querySelectorAll<HTMLElement>('[data-step]'))
      : [];

    const ctx = gsap.context(() => {
      let current = -1;
      // Steps light up cumulatively rather than spotlighting one at a time, so
      // the section never leaves finished content stranded at low opacity once
      // the reader has scrolled past it.
      const activate = (index: number) => {
        if (index === current || !stepEls.length) return;
        current = index;
        stepEls.forEach((node, i) => {
          const lit = i <= index;
          node.dataset.active = i === index ? 'true' : 'false';
          gsap.to(node, {
            // 0.9, not 0.5: the step bodies are bone-soft, which only clears
            // 4.5:1 at full strength, so half opacity dropped them to ~2.2:1.
            // `scale` and the data-active border/underline still carry "recede".
            opacity: lit ? 1 : 0.9,
            scale: lit ? 1 : 0.985,
            duration: 0.7,
            ease: EASE.cinematic,
            overwrite: 'auto',
          });
        });
      };

      if (stepEls.length) activate(0);

      ScrollTrigger.create({
        trigger: el,
        start: shouldPin ? 'top top' : 'top 70%',
        end: shouldPin ? length : 'bottom 30%',
        pin: shouldPin,
        anticipatePin: shouldPin ? 1 : 0,
        scrub: SCRUB,
        onUpdate: (self) => {
          if (exposeProgress) {
            el.style.setProperty('--progress', self.progress.toFixed(4));
          }
          if (stepEls.length) {
            const i = Math.min(
              stepEls.length - 1,
              Math.floor(self.progress * stepEls.length),
            );
            activate(i);
          }
        },
      });
    }, el);

    return () => {
      ctx.revert();
      // `revert()` does not clean up a property we set by hand.
      el.style.removeProperty('--progress');
    };
  }, [pin, length, steps, exposeProgress]);

  return (
    <section ref={ref} id={id} className={cn('relative', className)}>
      {children}
    </section>
  );
}
