'use client';

import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

/**
 * The dark futuristic room: fog, a subtly reflective floor, and the cinematic
 * lighting rig (warm key + rim + cool fill). Kept procedural and cheap.
 */
export function Environment() {
  const keyLight = useRef<THREE.PointLight>(null);

  useFrame((state) => {
    // Gentle flicker on the warm key light for a "living" volumetric feel.
    if (keyLight.current) {
      const t = state.clock.elapsedTime;
      keyLight.current.intensity = 22 + Math.sin(t * 1.7) * 1.5 + Math.sin(t * 0.6) * 1;
    }
  });

  return (
    <>
      <fog attach="fog" args={['#030303', 6, 26]} />
      <color attach="background" args={['#030303']} />

      {/* Ambient base — very low, keeps shadows deep */}
      <ambientLight intensity={0.12} color="#20140c" />

      {/* Warm key light, upper-right, echoing the reference lighting */}
      <pointLight
        ref={keyLight}
        position={[4, 3, 3]}
        intensity={22}
        distance={20}
        decay={2}
        color="#FF7A1F"
      />

      {/* Cool fill from the left to sculpt the device */}
      <pointLight position={[-5, 1, 2]} intensity={4} distance={18} decay={2} color="#2a3550" />

      {/* Rim light from behind for edge definition */}
      <spotLight
        position={[-2, 4, -5]}
        angle={0.7}
        penumbra={1}
        intensity={30}
        distance={24}
        color="#FF6A00"
      />

      {/* Reflective-ish dark floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -2.4, 0]} receiveShadow>
        <planeGeometry args={[60, 60]} />
        <meshStandardMaterial
          color="#050505"
          roughness={0.45}
          metalness={0.85}
          envMapIntensity={0.4}
        />
      </mesh>
    </>
  );
}
