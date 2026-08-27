'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { seeded } from '@/lib/utils';
import type { PerfTier } from '@/hooks/usePerfTier';
import { PERF } from '@/lib/constants';

/**
 * Atmospheric dust. A single Points cloud with additive ember-tinted sprites,
 * drifting slowly. Count scales with the performance tier. No per-frame React.
 */
export function FloatingParticles({ tier }: { tier: PerfTier }) {
  const count = PERF.particles[tier];
  const pointsRef = useRef<THREE.Points>(null);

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
    g.addColorStop(0, 'rgba(255,180,110,0.9)');
    g.addColorStop(0.4, 'rgba(255,120,30,0.35)');
    g.addColorStop(1, 'rgba(255,106,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);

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
      <pointsMaterial
        map={texture}
        size={0.08}
        sizeAttenuation
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        opacity={0.8}
        color="#ffb27a"
      />
    </points>
  );
}
