'use client';

import { useEffect } from 'react';
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { scrollStore } from '@/lib/scrollStore';
import { setLenis } from '@/lib/lenisStore';
import { useReducedMotion } from './useReducedMotion';

/**
 * Boots Lenis smooth scrolling and wires it into GSAP ScrollTrigger so every
 * scroll-linked timeline shares one authoritative scroll position. Also pushes
 * the global normalized progress into `scrollStore` for the 3D camera rig.
 *
 * Returns nothing — mount once, near the root.
 */
export function useLenis() {
  const reduced = useReducedMotion();

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);

    // Reduced motion: skip Lenis entirely, use native scroll, still feed store.
    if (reduced) {
      const onScroll = () => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        scrollStore.set(max > 0 ? window.scrollY / max : 0);
      };
      window.addEventListener('scroll', onScroll, { passive: true });
      onScroll();
      ScrollTrigger.refresh();
      return () => window.removeEventListener('scroll', onScroll);
    }

    const lenis = new Lenis({
      duration: 1.35,
      // Heavy, cinematic easing — expo-out feel.
      easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      wheelMultiplier: 0.9,
      touchMultiplier: 1.4,
      lerp: 0.08,
    });

    // Expose the instance so anchor navigation can drive this same scroller.
    setLenis(lenis);

    // Canonical Lenis <-> ScrollTrigger integration: Lenis smooths native
    // window scroll, and every scroll tick updates ScrollTrigger + our store.
    lenis.on('scroll', (e: { progress: number; velocity: number }) => {
      scrollStore.set(e.progress, e.velocity);
      ScrollTrigger.update();
    });

    const raf = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);

    const refresh = () => ScrollTrigger.refresh();
    window.addEventListener('resize', refresh);

    // Ensure triggers measure correctly after fonts / layout settle.
    const t = window.setTimeout(refresh, 300);

    return () => {
      window.clearTimeout(t);
      window.removeEventListener('resize', refresh);
      gsap.ticker.remove(raf);
      setLenis(null);
      lenis.destroy();
    };
  }, [reduced]);
}
