'use client';

import { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { AdaptiveDpr, Preload } from '@react-three/drei';
import { Environment } from './Environment';
import { LightBars } from './LightBars';
import { FloatingParticles } from './FloatingParticles';
import { ProductDevice } from './ProductDevice';
import { SpatialInterface } from './SpatialInterface';
import { CameraRig } from './CameraRig';
import { usePerfTier } from '@/hooks/usePerfTier';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useMousePosition } from '@/hooks/useMousePosition';
import { PERF } from '@/lib/constants';

/**
 * The fixed, full-viewport 3D world. It sits behind all DOM sections and is
 * driven entirely by scroll (via CameraRig + scrollStore). Heavy work is gated
 * by performance tier and reduced-motion.
 */
export function Scene() {
  const tier = usePerfTier();
  const reduced = useReducedMotion();
  const mobile = useMediaQuery('(max-width: 767px)');
  const pointer = useMousePosition();

  const dpr = PERF.dpr[tier];

  return (
    <div className="fixed inset-0 z-0" aria-hidden>
      <Canvas
        gl={{
          antialias: tier !== 'low',
          alpha: false,
          powerPreference: 'high-performance',
        }}
        dpr={[1, dpr]}
        camera={{ position: [0.6, 0.3, 7.5], fov: 42, near: 0.1, far: 100 }}
        frameloop={reduced ? 'demand' : 'always'}
      >
        <Suspense fallback={null}>
          <Environment />
          <LightBars tier={tier} />
          {!reduced && <FloatingParticles tier={tier} />}
          <ProductDevice tier={tier} />
          <SpatialInterface tier={tier} />
          <CameraRig pointer={pointer} reduced={reduced} mobile={mobile} />
          <Preload all />
        </Suspense>
        <AdaptiveDpr pixelated />
      </Canvas>
    </div>
  );
}
