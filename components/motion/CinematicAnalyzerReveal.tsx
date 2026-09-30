'use client';

import { useRef, ReactNode } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useIsomorphicLayoutEffect } from '@/hooks/useIsomorphicLayoutEffect';
import { cn } from '@/lib/utils';

if (typeof window !== 'undefined') gsap.registerPlugin(ScrollTrigger);

export function CinematicAnalyzerReveal({ children, className }: { children: ReactNode; className?: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useIsomorphicLayoutEffect(() => {
    if (!containerRef.current || !contentRef.current) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = gsap.context(() => {
      // Create the slow motion cinematic entrance
      gsap.fromTo(
        contentRef.current,
        { 
          z: -120, 
          rotationX: 10,
          rotationY: 2,
          opacity: 0,
          scale: 0.92,
          y: 40
        },
        {
          z: 0,
          rotationX: 0,
          rotationY: 0,
          opacity: 1,
          scale: 1,
          y: 0,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: containerRef.current,
            start: 'top 90%',
            end: 'top 30%',
            scrub: 1.5,
          }
        }
      );
    }, containerRef);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={containerRef} className={cn('relative w-full [perspective:2000px]', className)}>
      <div 
        ref={contentRef} 
        className="will-change-transform [transform-style:preserve-3d]"
      >
        {children}
      </div>
    </div>
  );
}
