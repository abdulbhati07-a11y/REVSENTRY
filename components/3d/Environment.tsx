'use client';

import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { paletteFor } from '@/lib/palette';

/**
 * The room: fog, a subtly reflective floor, and the cinematic lighting rig.
 * Kept procedural and cheap.
 *
 * These colours cannot come from the CSS tokens the DOM uses — three.js wants
 * real values, and a custom property never reaches the GPU — so they come from
 * lib/palette.ts, which mirrors :root by hand and is switched by the same
 * `prefers-color-scheme` signal the CSS media query follows.
 *
 * `room` is the one that matters most: it is both the fog and the clear colour,
 * so if it ever drifts from the CSS canvas the hero shows a hard rectangle edge
 * where the WebGL viewport ends. It tracks --ink-900 in whichever theme is
 * live.
 *
 * `floor` is not like the others. It is a metal (`metalness: 0.85`), and a metal
 * shows its base colour only through what it reflects — with nothing in the
 * scene to reflect, the value is close to inert and the floor renders near
 * black. That is the intended look on the dark ground rather than a defect, and
 * changing the colour alone will not move it. On the light ground it would read
 * as a black horizon across a cream room, so light mode also drops the
 * metalness and lets the plane behave as ordinary matte surface instead.
 */
export function Environment() {
  const keyLight = useRef<THREE.PointLight>(null);
  const light = useMediaQuery('(prefers-color-scheme: light)');
  const p = paletteFor(light);

  const room = p.ink900;

  /*
    The rig was built to sculpt a dark device against a dark ground. On a cream
    ground the same intensities that read as cinematic rim-light on near-black
    blow straight out to white, so light mode brings the two brightest lights
    down hard. Ambient moves the other way: a bright ground needs more fill, or
    the dark device reads as a flat silhouette with no form in it.
  */
  const keyIntensity = light ? 7 : 22;
  const rimIntensity = light ? 10 : 30;
  const fillIntensity = light ? 2 : 4;
  const ambientIntensity = light ? 0.55 : 0.12;

  useFrame((state) => {
    // Gentle flicker on the key light for a "living" volumetric feel. Expressed
    // as a proportion of the base so the two themes flicker by the same amount
    // rather than the light theme flickering by 3x.
    if (keyLight.current) {
      const t = state.clock.elapsedTime;
      keyLight.current.intensity =
        keyIntensity * (1 + Math.sin(t * 1.7) * 0.068 + Math.sin(t * 0.6) * 0.045);
    }
  });

  return (
    <>
      <fog attach="fog" args={[room, 6, 26]} />
      <color attach="background" args={[room]} />

      {/* Ambient base — very low on the dark ground, so the device is sculpted
          by the key/rim lights rather than flattened by fill. Raised in light
          mode, where the ground itself is the brightest thing in frame.

          The colour is a literal in both branches and must stay one: the text
          tokens invert with the theme (bone-soft is pale on the dark ground and
          dark on the light one), so borrowing one here as a "light tint" feeds
          the ambient light a near-black and drops the floor out from under the
          scene. These are scene colours, not text colours. */}
      <ambientLight
        intensity={ambientIntensity}
        color={light ? '#DCE6E1' : '#2E5A4E'}
      />

      {/* Warm key light, upper-right, echoing the reference lighting */}
      <pointLight
        ref={keyLight}
        position={[4, 3, 3]}
        intensity={keyIntensity}
        distance={20}
        decay={2}
        color={p.ember}
      />

      {/* Cool fill from the left to sculpt the device */}
      <pointLight
        position={[-5, 1, 2]}
        intensity={fillIntensity}
        distance={18}
        decay={2}
        color={p.emberDeep}
      />

      {/* Rim light from behind for edge definition */}
      <spotLight
        position={[-2, 4, -5]}
        angle={0.7}
        penumbra={1}
        intensity={rimIntensity}
        distance={24}
        color={p.emberBright}
      />

      {/* Floor. Metal on the dark ground, matte on the light one — see the note
          at the top of this file.

          Light mode also carries a little emissive, which is doing one specific
          job: the lights are point lights with `decay: 2`, so the floor falls off
          fast and the far corners of the frame land around #616D68 — a mid-dark
          grey band across the bottom of a cream page, which is a long way from
          the ground the palette specifies. On the dark ground that same falloff
          is invisible, because everything it could darken is already dark.

          Raising the ambient light would fix the floor but would lift the device
          with it, and the device is meant to stay dark and be sculpted by the
          key/rim. Emissive moves the floor and nothing else. It is tinted to
          --ink-900 rather than left white so the lift is a return toward the
          page, not a new light source, and it is zero in dark mode where the
          falloff is wanted. */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -2.4, 0]} receiveShadow>
        <planeGeometry args={[60, 60]} />
        <meshStandardMaterial
          color={light ? p.ink800 : '#14312A'}
          roughness={light ? 0.9 : 0.45}
          metalness={light ? 0.1 : 0.85}
          envMapIntensity={light ? 0.2 : 0.4}
          emissive={light ? p.ink900 : '#000000'}
          emissiveIntensity={light ? 0.5 : 0}
        />
      </mesh>
    </>
  );
}
