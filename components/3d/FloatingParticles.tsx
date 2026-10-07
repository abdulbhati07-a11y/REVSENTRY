'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { seeded } from '@/lib/utils';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { paletteFor, withAlpha } from '@/lib/palette';
import type { PerfTier } from '@/hooks/usePerfTier';
import { PERF } from '@/lib/constants';

/**
 * Atmospheric dust. A single Points cloud with additive accent-tinted sprites,
 * drifting slowly. Count scales with the performance tier. No per-frame React.
 *
 * The sprite is drawn on a canvas, so its gradient is built from the JS palette
 * rather than a token — canvas 2D resolves neither custom properties nor
 * `var()`.
 */
export function FloatingParticles({ tier }: { tier: PerfTier }) {
  const count = PERF.particles[tier];
  const pointsRef = useRef<THREE.Points>(null);
  const light = useMediaQuery('(prefers-color-scheme: light)');
  const p = paletteFor(light);

  const { positions, sizes } = useMemo(() => {
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (seeded(i * 3.1) - 0.5) * 22;
      positions[i * 3 + 1] = (seeded(i * 5.7) - 0.5) * 12;
      positions[i * 3 + 2] = (seeded(i * 9.3) - 0.5) * 16 - 2;
      sizes[i] = seeded(i * 2.2) * 0.05 + 0.012;
    }
    return { positions, sizes };
  }, [count]);

  const texture = useMemo(() => {
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, withAlpha(p.emberBright, 0.9));
    g.addColorStop(0.4, withAlpha(p.ember, 0.35));
    g.addColorStop(1, withAlpha(p.ember, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, [p]);

  // Rebuilt on a theme flip, so the outgoing texture has to be released or
  // every switch leaks a GPU texture.
  useEffect(() => () => texture.dispose(), [texture]);

  useFrame((state) => {
    const pts = pointsRef.current;
    if (!pts) return;
    const t = state.clock.elapsedTime;
    pts.rotation.y = t * 0.015;
    pts.position.y = Math.sin(t * 0.15) * 0.3;
  });

  return (
    <points ref={pointsRef} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-size" args={[sizes, 1]} />
      </bufferGeometry>
      {/* Additive dust can only add light, so on the light ground it settles
          toward invisible rather than turning into grey specks — which is the
          right outcome for atmosphere, and why the opacity comes down rather
          than the blending changing. */}
      <pointsMaterial
        map={texture}
        size={0.08}
        sizeAttenuation
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        opacity={light ? 0.3 : 0.8}
        color={p.emberBright}
      />
    </points>
  );
}
