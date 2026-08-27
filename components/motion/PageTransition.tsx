'use client';

import { useRef } from 'react';
import { usePathname } from 'next/navigation';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { EASE } from '@/lib/animations';
import { getLenis } from '@/lib/lenisStore';
import { useIsomorphicLayoutEffect } from '@/hooks/useIsomorphicLayoutEffect';
import { BRAND } from '@/lib/constants';

const PANELS = 5;

/**
 * The route curtain — a set of ember-edged panels that sweep off the new page
 * as it commits, with the wordmark held for a beat behind them.
 *
 * Why an unveil rather than a fade-out/fade-in: the App Router commits the next
 * route asynchronously, so a "cover then navigate" sequence has to guess how
 * long the commit will take, and a wrong guess leaves the screen blanked. This
 * plays only after the new tree has mounted, which makes a stuck curtain
 * structurally impossible — and the panels are `pointer-events: none` and rest
 * off-screen in CSS, so even a dead script cannot block the page.
 *
 * The first paint is skipped: the landing page has its own preloader, and a
 * curtain on top of it would be two intros fighting.
 */
export function PageTransition() {
  const pathname = usePathname();
  const rootRef = useRef<HTMLDivElement>(null);
  const first = useRef(true);

  useIsomorphicLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    if (first.current) {
      first.current = false;
      return;
    }

    // A new route starts at the top. Lenis keeps its own scroll position, so it
    // has to be told directly or the incoming page opens mid-way down.
    const lenis = getLenis();
    if (lenis) lenis.scrollTo(0, { immediate: true });
    else window.scrollTo(0, 0);

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      ScrollTrigger.refresh();
      return;
    }

    const panels = root.querySelectorAll<HTMLElement>('.curtain-panel');
    const label = root.querySelector<HTMLElement>('[data-curtain-label]');

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        // Sections measured while the curtain was still covering them can end
        // up with stale trigger positions; re-measure once it is gone.
        onComplete: () => ScrollTrigger.refresh(),
      });

      tl.set(root, { autoAlpha: 1 })
        .set(panels, { yPercent: 0 })
        .set(label, { opacity: 1, y: 0 })
        .to(label, { opacity: 0, y: -18, duration: 0.4, ease: EASE.cinematic }, 0)
        .to(
          panels,
          {
            yPercent: -101,
            duration: 0.95,
            ease: EASE.expo,
            stagger: { each: 0.055, from: 'start' },
          },
          0.06,
        )
        .set(root, { autoAlpha: 0 });

      return () => {
        tl.kill();
      };
    }, root);

    return () => ctx.revert();
  }, [pathname]);

  return (
    <div
      ref={rootRef}
      aria-hidden
      className="pointer-events-none fixed inset-0 z-[95] flex opacity-0"
    >
      {Array.from({ length: PANELS }).map((_, i) => (
        <div
          key={i}
          className="curtain-panel relative h-full flex-1 border-r border-ember/10 last:border-r-0"
          style={{ transform: 'translateY(-101%)' }}
        />
      ))}

      <div className="absolute inset-0 flex items-center justify-center">
        <span
          data-curtain-label
          className="display text-sm tracking-ultra text-bone/70 opacity-0"
        >
          {BRAND.name}
        </span>
      </div>
    </div>
  );
}
