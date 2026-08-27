'use client';

import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { BRAND } from '@/lib/constants';
import { MagneticButton } from '@/components/ui/MagneticButton';
import { TechnicalLabel } from '@/components/ui/TechnicalLabel';
import { RevealText } from '@/components/ui/RevealText';

/**
 * HERO — full viewport, near-black. The 3D device lives behind (in Scene).
 * The copy reveals after the preloader hands off (`ready`).
 */
export function Hero({ ready }: { ready: boolean }) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ready) return;
    const el = rootRef.current;
    if (!el) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      // Every element that starts at opacity-0 must be revealed here, or it
      // stays invisible for reduced-motion visitors ([data-hero-label] was
      // missing from this list).
      gsap.set(
        el.querySelectorAll('.reveal-word-inner, [data-hero-fade], [data-hero-label]'),
        { yPercent: 0, opacity: 1 },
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
          { yPercent: 115 },
          { yPercent: 0, duration: 1.2, ease: 'expo.out', stagger: 0.09 },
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
          <div data-hero-label className="mb-6 flex items-center gap-3 opacity-0">
            <span className="h-px w-10 bg-ember" />
            <TechnicalLabel className="text-bone-soft">{BRAND.label}</TechnicalLabel>
          </div>

          <h1 className="display text-giant text-bone">
            <RevealText text={'NEVER MISS\nA DROP.'} />
          </h1>

          <p
            data-hero-fade
            className="mt-8 max-w-md text-base leading-relaxed text-bone-soft opacity-0 sm:text-lg"
          >
            REVSENTRY watches your Shopify revenue, conversion, refunds and ad
            spend around the clock — detecting drops the moment they start and
            telling you the likely cause before they cost real money.
          </p>

          <div data-hero-fade className="mt-10 flex flex-wrap items-center gap-4 opacity-0">
            <MagneticButton href="/signup">START FREE</MagneticButton>
            <MagneticButton href="#intelligence" variant="ghost" showArrow>
              SEE A LIVE DROP
            </MagneticButton>
          </div>
        </div>
      </div>

      {/* scroll hint */}
      <div
        data-hero-fade
        className="absolute bottom-8 left-1/2 flex -translate-x-1/2 flex-col items-center gap-2 opacity-0"
      >
        <TechnicalLabel className="text-[0.55rem] text-bone-mute">SCROLL</TechnicalLabel>
        <span className="h-8 w-px animate-pulse bg-gradient-to-b from-ember to-transparent" />
      </div>
    </section>
  );
}
