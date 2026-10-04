'use client';

import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { scrollStore } from '@/lib/scrollStore';
import { clamp, smoothstep } from '@/lib/utils';
import type { MutableRefObject } from 'react';

interface Keyframe {
  t: number;
  pos: [number, number, number];
  target: [number, number, number];
}

/**
 * Scroll-driven cinematic camera. We define keyframes across the normalized
 * document progress and interpolate position + look-at target between them
 * with smoothstep, so the camera behaves like a real dolly/orbit rig rather
 * than snapping between sections. Mouse adds a whisper of parallax.
 */
const KEYFRAMES: Keyframe[] = [
  // Hero — establishing shot, device center-right
  { t: 0.0, pos: [0.6, 0.3, 7.5], target: [0.2, 0, 0] },
  // Approach
  { t: 0.12, pos: [0.3, 0.15, 5.2], target: [0.1, 0, 0] },
  // Slight orbit + rotation
  { t: 0.24, pos: [-1.4, 0.4, 4.3], target: [0, 0, 0] },
  // Interface reveal — move toward screen
  { t: 0.36, pos: [0.1, 0.05, 3.2], target: [0, 0.05, 0] },
  // Signal network — pull back, elevated
  { t: 0.48, pos: [1.8, 1.1, 5.8], target: [0, 0, -1] },
  // AI analysis — closer, from left
  { t: 0.6, pos: [-1.6, 0.2, 4.0], target: [-0.1, 0, 0] },
  // Automation — mid
  { t: 0.7, pos: [0.2, 0.6, 5.0], target: [0, 0, 0] },
  // Product reveal — dramatic, far + wide
  { t: 0.82, pos: [-0.4, -0.3, 8.6], target: [0.1, 0.1, 0] },
  // Big typography — drift laterally, device recedes
  { t: 0.9, pos: [2.6, 0.2, 9.5], target: [1.2, 0, -1] },
  // Final CTA — minimal, device tiny/distant
  { t: 1.0, pos: [0.0, 0.0, 12.0], target: [0, 0, -2] },
];

/**
 * Hero framing offset, in world units.
 *
 * The hero copy column is a fixed ~480px wide, and the device is ~565px wide.
 * At 1024px they cannot both fit (480 + 565 > 1024), so narrowing the copy can
 * never be enough on its own: the device has to move.
 *
 * `px per world unit` is set by the viewport HEIGHT and the fov, not the width,
 * so a FIXED world offset shifts the device by a fixed pixel amount. That makes
 * one constant work at every width — it holds the device's left edge at the
 * horizontal centre, giving the copy the whole left half and letting the device
 * bleed off the right edge on narrow desktops, which suits the composition.
 *
 * It decays away over the first fifth of the scroll so the rest of the camera
 * journey is untouched.
 */
const HERO_SHIFT = 1.8;
const HERO_SHIFT_DECAY = 0.18;

function sampleKeyframes(p: number, outPos: THREE.Vector3, outTarget: THREE.Vector3) {
  let a = KEYFRAMES[0];
  let b = KEYFRAMES[KEYFRAMES.length - 1];
  for (let i = 0; i < KEYFRAMES.length - 1; i++) {
    if (p >= KEYFRAMES[i].t && p <= KEYFRAMES[i + 1].t) {
      a = KEYFRAMES[i];
      b = KEYFRAMES[i + 1];
      break;
    }
  }
  const span = b.t - a.t || 1;
  const local = smoothstep(0, 1, clamp((p - a.t) / span));
  outPos.set(
    THREE.MathUtils.lerp(a.pos[0], b.pos[0], local),
    THREE.MathUtils.lerp(a.pos[1], b.pos[1], local),
    THREE.MathUtils.lerp(a.pos[2], b.pos[2], local),
  );
  outTarget.set(
    THREE.MathUtils.lerp(a.target[0], b.target[0], local),
    THREE.MathUtils.lerp(a.target[1], b.target[1], local),
    THREE.MathUtils.lerp(a.target[2], b.target[2], local),
  );
}

export function CameraRig({
  pointer,
  reduced = false,
  mobile = false,
}: {
  pointer: MutableRefObject<{ nx: number; ny: number }>;
  reduced?: boolean;
  mobile?: boolean;
}) {
  const { camera } = useThree();
  const targetPos = useRef(new THREE.Vector3(0.6, 0.3, 7.5));
  const lookTarget = useRef(new THREE.Vector3(0.2, 0, 0));
  const currentLook = useRef(new THREE.Vector3(0.2, 0, 0));
  const parallax = useRef(new THREE.Vector2(0, 0));

  useFrame((_, delta) => {
    const dt = Math.min(delta, 1 / 30);
    const p = scrollStore.progress;

    sampleKeyframes(p, targetPos.current, lookTarget.current);

    // Mobile: dampen how far the camera travels so geometry stays framed.
    if (mobile) {
      targetPos.current.x *= 0.5;
      targetPos.current.z = Math.max(targetPos.current.z, 5.5);
    } else {
      // Desktop: hold the hero shot's device to the right of the copy column.
      // Subtracting from BOTH the eye and the look-at target translates the
      // camera sideways rather than turning it, so the viewing angle (and the
      // lighting on the device) is unchanged — only the framing moves.
      const shift = HERO_SHIFT * (1 - smoothstep(0, HERO_SHIFT_DECAY, p));
      targetPos.current.x -= shift;
      lookTarget.current.x -= shift;
    }

    // Mouse parallax (skip on reduced motion / mobile).
    if (!reduced && !mobile) {
      const px = pointer.current.nx * 0.35;
      const py = -pointer.current.ny * 0.22;
      parallax.current.x = THREE.MathUtils.lerp(parallax.current.x, px, 1 - Math.exp(-4 * dt));
      parallax.current.y = THREE.MathUtils.lerp(parallax.current.y, py, 1 - Math.exp(-4 * dt));
    } else {
      parallax.current.set(0, 0);
    }

    const lambda = reduced ? 12 : 3.2;
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, targetPos.current.x + parallax.current.x, 1 - Math.exp(-lambda * dt));
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, targetPos.current.y + parallax.current.y, 1 - Math.exp(-lambda * dt));
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, targetPos.current.z, 1 - Math.exp(-lambda * dt));

    currentLook.current.lerp(lookTarget.current, 1 - Math.exp(-lambda * dt));
    camera.lookAt(currentLook.current);
  });

  return null;
}
