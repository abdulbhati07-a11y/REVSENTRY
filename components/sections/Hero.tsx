'use client';

import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { EASE } from '@/lib/animations';
import { useIsomorphicLayoutEffect } from '@/hooks/useIsomorphicLayoutEffect';
import { BRAND } from '@/lib/constants';
import { MagneticButton } from '@/components/ui/MagneticButton';
import { TechnicalLabel } from '@/components/ui/TechnicalLabel';
import { RevealText } from '@/components/ui/RevealText';
import Link from 'next/link';

/**
 * HERO — full viewport, deep brown. The 3D device lives behind (in Scene).
 * The copy reveals after the preloader hands off (`ready`).
 */
export function Hero({ ready }: { ready: boolean }) {
  const rootRef = useRef<HTMLDivElement>(null);

  // The markup renders in its final, visible state; the hidden `from` state is
  // applied here, before the browser paints — the same progressive-enhancement
  // contract as `useReveal`. These elements used to carry `opacity-0` in their
  // class list, which meant a script that never ran (or a `ready` handoff that
  // never fired) left the hero copy permanently invisible. Nothing is hidden
  // under reduced motion, so that base state simply stays put.
  //
  // There is no flash to worry about: the opaque Preloader sits on z-[120] over
  // the hero from first paint until it hands off.
  useIsomorphicLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    gsap.set(el.querySelectorAll('[data-hero-label], [data-hero-fade]'), {
      opacity: 0,
    });
  }, []);

  useEffect(() => {
    if (!ready) return;
    const el = rootRef.current;
    if (!el) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      // `.reveal-word-inner` is the one hidden state that still lives in CSS
      // (`transform: translateY(110%)` in globals.css, owned by the landing
      // timelines), so it has to be unwound here — and unwinding it means
      // clearing the pixel `y` that percentage parses into, not just
      // `yPercent`, or the headline stays clipped by its mask. The fade targets
      // are listed too as a belt-and-braces measure — the layout effect above
      // leaves them untouched under reduced motion, so this is already a no-op
      // for them.
      gsap.set(
        el.querySelectorAll('.reveal-word-inner, [data-hero-fade], [data-hero-label]'),
        { yPercent: 0, y: 0, opacity: 1 },
      );
      return;
    }

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ delay: 0.15 });
      tl.fromTo(
        el.querySelectorAll('[data-hero-label]'),
        { opacity: 0, y: 12 },
        { opacity: 1, y: 0, duration: 0.9, ease: 'power3.out' },
      )
        .fromTo(
          el.querySelectorAll('.reveal-word-inner'),
          // `y: 0` clears the pixel offset GSAP parses from the CSS
          // `translateY(110%)` resting state (see hooks/useWordReveal.ts).
          //
          // That CSS state parks the words *below* the mask; this tween now
          // starts them *above* it and drops them in. The two disagree for the
          // instant between first paint and `ready`, which is harmless only
          // because the Preloader is opaque over the hero for that whole
          // window - the words change sides behind it, unseen. `y: 0` is what
          // makes the tween's own start state authoritative either way.
          { yPercent: -115, y: 0 },
          { yPercent: 0, duration: 1.2, ease: EASE.drop, stagger: 0.09 },
          '-=0.5',
        )
        .fromTo(
          el.querySelectorAll('[data-hero-fade]'),
          { opacity: 0, y: 18 },
          { opacity: 1, y: 0, duration: 1, ease: 'power3.out', stagger: 0.12 },
          '-=0.7',
        );

      // Scroll-driven fade of hero copy as the camera dives in.
      gsap.to(el.querySelector('[data-hero-content]'), {
        opacity: 0,
        y: -60,
        scrollTrigger: {
          trigger: el,
          start: 'top top',
          end: '60% top',
          scrub: true,
        },
      });
    }, el);

    return () => ctx.revert();
  }, [ready]);

  return (
    <section
      id="hero"
      ref={rootRef}
      className="relative z-10 flex min-h-screen items-center"
    >
      <div
        data-hero-content
        className="mx-auto flex w-full max-w-[1600px] flex-col px-5 sm:px-8"
      >
        <div className="max-w-2xl">
          <div data-hero-label className="mb-6 flex items-center gap-3">
            <span className="h-px w-10 bg-ember" />
            <TechnicalLabel className="text-bone-soft">{BRAND.label}</TechnicalLabel>
          </div>

          <h1 className="display text-giant text-bone">
            <RevealText text={'NEVER MISS\nA DROP.'} />
          </h1>

          <p
            data-hero-fade
            className="mt-8 max-w-[min(28rem,40vw)] text-base leading-relaxed text-bone-soft sm:text-lg"
          >
            REVSENTRY watches your Shopify revenue, conversion, refunds and ad
            spend around the clock — detecting drops the moment they start and
            telling you the likely cause before they cost real money.
          </p>

          <div data-hero-fade className="mt-10 flex flex-wrap items-center gap-4">
            <MagneticButton href="/signup">START FREE</MagneticButton>
            <MagneticButton href="#intelligence" variant="ghost" showArrow>
              SEE A LIVE DROP
            </MagneticButton>
          </div>

          <p data-hero-fade className="mt-6 text-sm text-bone-soft">
            <Link
              href="/signup"
              data-cursor="expand"
              className="border-b border-ember/40 pb-0.5 font-medium text-bone transition-colors duration-300 hover:border-ember hover:text-ember-bright"
            >
              Create your free account
            </Link>{' '}
            and get a full review of your store in minutes.
          </p>
        </div>
      </div>

      {/* scroll hint */}
      <div
        data-hero-fade
        className="absolute bottom-8 left-1/2 flex -translate-x-1/2 flex-col items-center gap-2"
      >
        <TechnicalLabel className="text-[0.55rem] text-bone-mute">SCROLL</TechnicalLabel>
        <span className="h-8 w-px animate-pulse bg-gradient-to-b from-ember to-transparent" />
      </div>
    </section>
  );
}
