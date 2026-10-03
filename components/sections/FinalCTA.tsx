'use client';

import { useWordReveal } from '@/hooks/useWordReveal';
import { RevealText } from '@/components/ui/RevealText';
import { TechnicalLabel } from '@/components/ui/TechnicalLabel';
import { MagneticButton } from '@/components/ui/MagneticButton';
import { BRAND } from '@/lib/constants';
import { useIsomorphicLayoutEffect } from '@/hooks/useIsomorphicLayoutEffect';
import { gsap } from 'gsap';
import { useRef } from 'react';

/**
 * SCENE 09 — FINAL CTA. Everything minimal, near-pure-black (the rig has pushed
 * the device far into the distance as a tiny ember light). Brand + tagline +
 * the magnetic ENTER button.
 */
export function FinalCTA() {
  const ref = useWordReveal<HTMLDivElement>({ stagger: 0.12 });
  const containerRef = useRef<HTMLElement>(null);
  const bgRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useIsomorphicLayoutEffect(() => {
    if (!containerRef.current || !contentRef.current || !bgRef.current) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        contentRef.current,
        {
          z: -200,
          y: 100,
          rotationX: -10,
          scale: 0.9,
          opacity: 0,
        },
        {
          z: 0,
          y: 0,
          rotationX: 0,
          scale: 1,
          opacity: 1,
          duration: 1.5,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: containerRef.current,
            start: 'top 70%',
            end: 'top 20%',
            scrub: 1,
          },
        }
      );

      gsap.fromTo(
        bgRef.current,
        { opacity: 0 },
        {
          opacity: 0.4,
          scrollTrigger: {
            trigger: containerRef.current,
            start: 'top 80%',
            end: 'bottom bottom',
            scrub: true,
          }
        }
      );
    }, containerRef);

    return () => ctx.revert();
  }, []);

  return (
    <section
      id="cta"
      ref={containerRef}
      className="relative z-10 flex min-h-screen flex-col items-center justify-center px-5 text-center [perspective:1500px]"
    >
      <div 
        ref={bgRef} 
        className="cta-scrim pointer-events-none absolute inset-0 -z-10 bg-ink-900"
        aria-hidden 
      />
      <div ref={contentRef} className="will-change-transform [transform-style:preserve-3d]">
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
      </div>
    </section>
  );
}
