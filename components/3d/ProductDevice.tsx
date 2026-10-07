'use client';

import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { ProductScreen } from './ProductScreen';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { paletteFor } from '@/lib/palette';
import type { PerfTier } from '@/hooks/usePerfTier';
import { scrollStore } from '@/lib/scrollStore';
import { smoothstep } from '@/lib/utils';

const SCREEN_W = 3.2;
const SCREEN_H = 2.0;
const BEZEL = 0.12;

/**
 * A premium procedural laptop. Dark metallic body, thin profile, subtle bevels,
 * a glass screen showing the live REVSENTRY dashboard, and a faint keyboard deck.
 *
 * The whole device floats; `screenActive` gates the (heavier) Html dashboard.
 */
export function ProductDevice({ tier }: { tier: PerfTier }) {
  const floatRef = useRef<THREE.Group>(null);
  const lidRef = useRef<THREE.Group>(null);
  const light = useMediaQuery('(prefers-color-scheme: light)');
  const p = paletteFor(light);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const p = scrollStore.progress;
    if (floatRef.current) {
      // slow cinematic float
      floatRef.current.position.y = Math.sin(t * 0.5) * 0.06;
      floatRef.current.rotation.z = Math.sin(t * 0.3) * 0.006;
      // scroll-driven yaw: device turns as we approach, settles at reveal
      const yaw = smoothstep(0.1, 0.32, p) * 0.4 - smoothstep(0.75, 0.9, p) * 0.55;
      floatRef.current.rotation.y = yaw + Math.sin(t * 0.2) * 0.02;
      // device recedes slightly during network scene, returns for reveal
      const recede = smoothstep(0.4, 0.55, p) * 0.6 - smoothstep(0.7, 0.82, p) * 0.6;
      floatRef.current.position.z = -recede;
    }
    if (lidRef.current) {
      // lid opens fully as interface is revealed
      const open = -0.16 - smoothstep(0.28, 0.4, p) * 0.02;
      lidRef.current.rotation.x = open;
    }
  });

  // The device is the one object that does NOT invert with the theme. A product
  // does not repaint when the page around it does — a dark anodised body on a
  // cream ground reads as a photograph of a real object, which is the whole
  // effect, and a pale body on a pale ground would simply disappear. It is also
  // the only choice that keeps the glowing screen legible in both themes.
  //
  // Worth knowing that at this metalness almost none of the base colour
  // survives as diffuse, and there is no environment map in the scene for it to
  // reflect instead, so the body renders near black and reads mainly through
  // the key/rim specular and the unlit `meshBasicMaterial` accents below.
  const bodyInk = light ? '#16211E' : '#0F1F1B';
  const metal = (
    <meshStandardMaterial color={bodyInk} roughness={0.34} metalness={0.92} envMapIntensity={0.6} />
  );

  const smooth = tier !== 'low' ? 4 : 2;

  return (
    <group ref={floatRef}>
      {/* Base / keyboard deck */}
      <group position={[0, -SCREEN_H / 2 - 0.02, 0]}>
        <RoundedBox args={[SCREEN_W + BEZEL, 0.12, 2.2]} radius={0.05} smoothness={smooth} position={[0, 0, 0.9]}>
          {metal}
        </RoundedBox>
        {/* keyboard inset */}
        <mesh position={[0, 0.065, 0.75]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[SCREEN_W - 0.4, 1.3]} />
          <meshStandardMaterial color="#080F0E" roughness={0.6} metalness={0.5} />
        </mesh>
        {/* trackpad */}
        <mesh position={[0, 0.066, 1.55]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.9, 0.55]} />
          <meshStandardMaterial color="#0B1412" roughness={0.4} metalness={0.7} />
        </mesh>
        {/* hinge accent */}
        <mesh position={[0, 0.02, -0.02]}>
          <boxGeometry args={[SCREEN_W - 0.2, 0.03, 0.05]} />
          <meshBasicMaterial color={p.ember} toneMapped={false} />
        </mesh>
      </group>

      {/* Lid — hinged at the back edge of the base */}
      <group ref={lidRef} position={[0, -SCREEN_H / 2 - 0.02, -0.02]} rotation={[-0.16, 0, 0]}>
        <group position={[0, SCREEN_H / 2 + 0.02, 0]}>
          {/* Lid shell */}
          <RoundedBox args={[SCREEN_W + BEZEL, SCREEN_H + BEZEL, 0.08]} radius={0.05} smoothness={smooth} position={[0, 0, -0.05]}>
            {metal}
          </RoundedBox>
          {/* Screen glass surface (front face) */}
          <mesh position={[0, 0, 0.001]}>
            <planeGeometry args={[SCREEN_W, SCREEN_H]} />
            <meshPhysicalMaterial
              color="#060D0C"
              roughness={0.12}
              metalness={0}
              transmission={0}
              clearcoat={1}
              clearcoatRoughness={0.15}
              reflectivity={0.5}
            />
          </mesh>
          {/* Live dashboard mounted onto the screen */}
          <group position={[0, 0, 0.006]}>
            <ProductScreen width={SCREEN_W} height={SCREEN_H} />
          </group>
          {/* Brand etch on lid back */}
          <mesh position={[0, 0, -0.092]}>
            <circleGeometry args={[0.08, 24]} />
            <meshBasicMaterial color={p.ember} toneMapped={false} />
          </mesh>
        </group>
      </group>
    </group>
  );
}
