'use client';

import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

/**
 * The dark futuristic room: fog, a subtly reflective floor, and the cinematic
 * lighting rig (warm key + rim + cool fill). Kept procedural and cheap.
 *
 * The values here are the WebGL half of the site palette, so they have to be
 * real colours rather than the CSS variables the DOM uses — which means they
 * must be kept in step with `--ink-900` in app/globals.css BY HAND.
 *
 * `room` is the one that matters most: it is both the fog and the clear colour,
 * so if it ever drifts from the CSS canvas the hero shows a hard rectangle edge
 * where the WebGL viewport ends.
 *
 * `floor` is not like the others. It is a metal (`metalness: 0.85`), and a metal
 * shows its base colour only through what it reflects — with nothing in the
 * scene to reflect, this value is close to inert and the floor renders near
 * black. It has done so since the first commit, so that is the intended look
 * rather than a defect; changing this colour alone will not move it.
 */
export function Environment() {
  const keyLight = useRef<THREE.PointLight>(null);

  const room = '#3B2115'; // === --ink-900
  const floor = '#4C2610';
  const ambientColor = '#68381D';
  const ambientIntensity = 0.12;

  useFrame((state) => {
    // Gentle flicker on the warm key light for a "living" volumetric feel.
    if (keyLight.current) {
      const t = state.clock.elapsedTime;
      keyLight.current.intensity = 22 + Math.sin(t * 1.7) * 1.5 + Math.sin(t * 0.6) * 1;
    }
  });

  return (
    <>
      <fog attach="fog" args={[room, 6, 26]} />
      <color attach="background" args={[room]} />

      {/* Ambient base — very low, so the device is sculpted by the key/rim
          lights rather than flattened by fill. */}
      <ambientLight intensity={ambientIntensity} color={ambientColor} />

      {/* Warm key light, upper-right, echoing the reference lighting */}
      <pointLight
        ref={keyLight}
        position={[4, 3, 3]}
        intensity={22}
        distance={20}
        decay={2}
        color="#D9525C"
      />

      {/* Cool fill from the left to sculpt the device */}
      <pointLight position={[-5, 1, 2]} intensity={4} distance={18} decay={2} color="#944F29" />

      {/* Rim light from behind for edge definition */}
      <spotLight
        position={[-2, 4, -5]}
        angle={0.7}
        penumbra={1}
        intensity={30}
        distance={24}
        color="#BC2632"
      />

      {/* Reflective-ish dark floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -2.4, 0]} receiveShadow>
        <planeGeometry args={[60, 60]} />
        <meshStandardMaterial
          color={floor}
          roughness={0.45}
          metalness={0.85}
          envMapIntensity={0.4}
        />
      </mesh>
    </>
  );
}
