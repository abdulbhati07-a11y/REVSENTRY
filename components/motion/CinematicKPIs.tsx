'use client';

import { useRef, ReactNode } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useIsomorphicLayoutEffect } from '@/hooks/useIsomorphicLayoutEffect';
import { cn } from '@/lib/utils';

if (typeof window !== 'undefined') gsap.registerPlugin(ScrollTrigger);

export function CinematicKPIs({ 
  children, 
  enabled = true, 
  className 
}: { 
  children: ReactNode; 
  enabled?: boolean; 
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);

  useIsomorphicLayoutEffect(() => {
    if (!enabled || !containerRef.current || !glowRef.current) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const cards = Array.from(containerRef.current.children).filter(el => el !== glowRef.current);
    if (cards.length === 0) return;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: containerRef.current,
          start: 'top 85%',
        }
      });

      // 1. Background pulse effect
      tl.fromTo(
        glowRef.current,
        { opacity: 0 },
        {
          opacity: 1,
          duration: 0.8,
          ease: 'power2.out',
        }
      ).to(
        glowRef.current,
        {
          opacity: 0,
          duration: 1.5,
          ease: 'power2.in',
        },
        "+=0.5"
      );

      // 2. Fly in from negative z, slight tilt, stagger
      gsap.fromTo(
        cards,
        {
          z: -80,
          rotationX: -8,
          opacity: 0,
          y: 20
        },
        {
          z: 0,
          rotationX: 0,
          opacity: 1,
          y: 0,
          duration: 1.2,
          ease: 'power3.out',
          stagger: 0.12,
          scrollTrigger: {
            trigger: containerRef.current,
            start: 'top 85%',
          }
        }
      );
    }, containerRef);

    return () => ctx.revert();
  }, [enabled]);

  return (
    <div ref={containerRef} className={cn('relative [perspective:1200px]', className)}>
      <div 
        ref={glowRef} 
        className="pointer-events-none absolute inset-0 -z-10 rounded-xl bg-ember/10 blur-xl opacity-0"
        aria-hidden
      />
      {children}
    </div>
  );
}
