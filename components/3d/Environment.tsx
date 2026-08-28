'use client';

import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useTheme } from '@/hooks/useTheme';

/**
 * The dark futuristic room: fog, a subtly reflective floor, and the cinematic
 * lighting rig (warm key + rim + cool fill). Kept procedural and cheap.
 */
export function Environment() {
  const keyLight = useRef<THREE.PointLight>(null);
  const theme = useTheme();
  const light = theme === 'light';

  // In light mode the room repaints as warm paper: the fog + clear colour lift
  // to a bright neutral and the floor/ambient fill warm to match. The ember key
  // and rim lights are left exactly as they are — the brand signature that
  // sculpts the device reads on either ground.
  const room = light ? '#ece7dd' : '#030303';
  const floor = light ? '#d7d1c6' : '#050505';
  const ambientColor = light ? '#cbb9a0' : '#20140c';
  const ambientIntensity = light ? 0.42 : 0.12;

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

      {/* Ambient base — very low in the dark; lifted in light so paper reads */}
      <ambientLight intensity={ambientIntensity} color={ambientColor} />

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
          color={floor}
          roughness={0.45}
          metalness={0.85}
          envMapIntensity={0.4}
        />
      </mesh>
    </>
  );
}
