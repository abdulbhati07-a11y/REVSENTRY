'use client';

import { useState, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { useLenis } from '@/hooks/useLenis';
import { Navbar } from '@/components/ui/Navbar';
import { CustomCursor } from '@/components/ui/CustomCursor';
import { NoiseOverlay } from '@/components/ui/NoiseOverlay';
import { ScrollProgress } from '@/components/ui/ScrollProgress';
import { Preloader } from '@/components/ui/Preloader';
import { Hero } from '@/components/sections/Hero';
import { SignalSection } from '@/components/sections/SignalSection';
import { SystemSection } from '@/components/sections/SystemSection';
import { IntelligenceSection } from '@/components/sections/IntelligenceSection';
import { AutomationSection } from '@/components/sections/AutomationSection';
import { ProductReveal } from '@/components/sections/ProductReveal';
import { TypographySection } from '@/components/sections/TypographySection';
import { FinalCTA } from '@/components/sections/FinalCTA';
import { Footer } from '@/components/sections/Footer';

// The 3D world is heavy — load it only on the client, after hydration.
const Scene = dynamic(
  () => import('@/components/3d/Scene').then((m) => m.Scene),
  { ssr: false },
);

/**
 * Root client experience. Owns the preloader gate, smooth scroll, the fixed 3D
 * canvas, and the ordered cinematic DOM sections that scroll over it.
 */
export function Experience() {
  const [ready, setReady] = useState(false);
  useLenis();

  const onPreloadComplete = useCallback(() => setReady(true), []);

  return (
    <>
      <Preloader onComplete={onPreloadComplete} />

      <CustomCursor />
      <Navbar />
      <ScrollProgress />

      {/* Fixed 3D world behind everything */}
      <Scene />

      {/* Subtle atmospheric gradient wash to seat the DOM into the scene */}
      <div
        className="pointer-events-none fixed inset-0 z-[1]"
        style={{
          background:
            'radial-gradient(90% 60% at 70% 20%, rgb(var(--ember-rgb) / 0.05), transparent 60%)',
        }}
        aria-hidden
      />

      <main className="relative z-10">
        <Hero ready={ready} />
        <SignalSection />
        <SystemSection />
        <IntelligenceSection />
        <AutomationSection />
        <ProductReveal />
        <TypographySection />
        <FinalCTA />
      </main>

      <Footer />

      <NoiseOverlay />
    </>
  );
}
