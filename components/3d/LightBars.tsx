'use client';

import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { paletteFor, type Palette } from '@/lib/palette';
import type { PerfTier } from '@/hooks/usePerfTier';

interface BarProps {
  position: [number, number, number];
  rotation?: [number, number, number];
  size: [number, number, number];
  intensity?: number;
  speed?: number;
  phase?: number;
  p: Palette;
  /** Glow strength. Light mode turns this down — see the note on `glow`. */
  glow: number;
}

/** A single emissive light bar with a soft glow sprite behind it. */
function Bar({
  position,
  rotation = [0, 0, 0],
  size,
  intensity = 1,
  speed = 0.6,
  phase = 0,
  p,
  glow,
}: BarProps) {
  const matRef = useRef<THREE.MeshBasicMaterial>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (matRef.current) {
      // subtle breathing pulse
      const pulse = 0.75 + Math.sin(t * speed + phase) * 0.25;
      matRef.current.opacity = pulse * intensity;
    }
  });

  return (
    <group position={position} rotation={rotation}>
      <mesh>
        <boxGeometry args={size} />
        <meshBasicMaterial ref={matRef} color={p.ember} toneMapped={false} transparent />
      </mesh>
      {/* Glow halo. Additive blending can only ever *add* light, which is what
          makes it read as a glow on the dark ground — and precisely why it
          fails on a cream one, where adding light to something already near
          white just clips. Light mode keeps the shape but leans on the bar's
          own emissive colour instead. */}
      <mesh scale={[1.6, 3, 1]}>
        <planeGeometry args={[size[0], size[1]]} />
        <meshBasicMaterial
          color={p.emberBright}
          transparent
          opacity={0.14 * intensity * glow}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

/**
 * Thin glowing architectural light elements arranged behind the device.
 * These are the primary source of the cinematic accent atmosphere.
 * On low tier we render fewer bars.
 */
export function LightBars({ tier }: { tier: PerfTier }) {
  const groupRef = useRef<THREE.Group>(null);
  const light = useMediaQuery('(prefers-color-scheme: light)');
  const p = paletteFor(light);
  const glow = light ? 0.3 : 1;

  useFrame((state) => {
    if (groupRef.current) {
      // very slow parallax drift so lights feel alive
      groupRef.current.position.x = Math.sin(state.clock.elapsedTime * 0.08) * 0.4;
    }
  });

  const full = tier !== 'low';

  return (
    <group ref={groupRef} position={[0, 0, -6]}>
      {/* Long horizontal beam */}
      <Bar p={p} glow={glow} position={[0, 2.4, 0]} size={[16, 0.02, 0.02]} intensity={1} speed={0.5} />
      {/* Lower horizontal beam */}
      <Bar p={p} glow={glow} position={[1, -2.2, 1]} size={[10, 0.015, 0.015]} intensity={0.7} speed={0.4} phase={1.2} />
      {/* Vertical bars */}
      <Bar p={p} glow={glow} position={[-6, 0, -1]} size={[0.02, 8, 0.02]} intensity={0.9} speed={0.6} phase={0.5} />
      <Bar p={p} glow={glow} position={[6.5, 0.5, -2]} size={[0.02, 6, 0.02]} intensity={0.8} speed={0.55} phase={2.1} />
      {full && (
        <>
          <Bar p={p} glow={glow} position={[-3.5, 1, -3]} size={[0.015, 4, 0.015]} intensity={0.5} speed={0.7} phase={3} />
          <Bar p={p} glow={glow} position={[3.5, -1, 2]} size={[0.015, 3, 0.015]} intensity={0.55} speed={0.65} phase={1.7} />
          {/* tiny illuminated nodes */}
          {[[-5, 3, 0], [5, 3, -1], [-4, -3, 1], [4.5, -2.5, 0]].map((pos, i) => (
            <mesh key={i} position={pos as [number, number, number]}>
              <sphereGeometry args={[0.03, 8, 8]} />
              <meshBasicMaterial color={p.emberBright} toneMapped={false} />
            </mesh>
          ))}
        </>
      )}
    </group>
  );
}
