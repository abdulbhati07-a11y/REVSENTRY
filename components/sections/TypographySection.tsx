'use client';

import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

/**
 * SCENE 08 — BIG TYPOGRAPHY. "MOVE BEFORE THE MARKET." rendered enormous and
 * animated physically: the two lines slide in opposite directions, scale, and
 * un-blur as they cross center, driven by scroll (not a plain fade).
 */
export function TypographySection() {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      gsap.set(el.querySelectorAll('[data-line]'), { x: 0, filter: 'blur(0px)', opacity: 1 });
      return;
    }

    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      const line1 = el.querySelector('[data-line="1"]');
      const line2 = el.querySelector('[data-line="2"]');

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: el,
          start: 'top bottom',
          end: 'bottom top',
          scrub: 1,
        },
      });

      // Deliberately no opacity in these tweens. The scrub spans
      // `top bottom` -> `bottom top`, so progress is only ~0.5 at the moment the
      // headline is centred and fully on screen — ramping opacity from 0.15 left
      // the largest type on the site sitting at ~0.57 exactly when it should
      // read cleanest. The xPercent drift and the blur ramp are unchanged.
      tl.fromTo(
        line1,
        { xPercent: 24, filter: 'blur(14px)' },
        { xPercent: -10, filter: 'blur(0px)', ease: 'none' },
      ).fromTo(
        line2,
        { xPercent: -24, filter: 'blur(14px)' },
        { xPercent: 10, filter: 'blur(0px)', ease: 'none' },
        0,
      );
    }, el);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={rootRef}
      className="relative z-10 flex min-h-screen flex-col items-center justify-center overflow-hidden py-32"
    >
      <div className="w-full">
        <h2 className="display text-mega leading-[0.85] text-bone">
          <span data-line="1" className="block whitespace-nowrap will-change-transform">
            MOVE BEFORE
          </span>
          <span
            data-line="2"
            className="block whitespace-nowrap will-change-transform ember-text"
          >
            THE DROP.
          </span>
        </h2>
      </div>
    </section>
  );
}
