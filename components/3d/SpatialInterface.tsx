'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { seeded, smoothstep, clamp } from '@/lib/utils';
import { scrollStore } from '@/lib/scrollStore';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { paletteFor } from '@/lib/palette';
import type { PerfTier } from '@/hooks/usePerfTier';

/**
 * The operational "signal network": nodes that appear and connect during the
 * SIGNAL scene, plus a few floating spatial panels for the SPATIAL scene.
 * Everything fades in/out based on scroll progress windows so it participates
 * in the single cinematic timeline rather than living on its own.
 */
export function SpatialInterface({ tier }: { tier: PerfTier }) {
  const groupRef = useRef<THREE.Group>(null);
  const light = useMediaQuery('(prefers-color-scheme: light)');
  const p = paletteFor(light);
  const nodeCount = tier === 'low' ? 14 : tier === 'mid' ? 22 : 32;

  const { nodePositions, linePositions } = useMemo(() => {
    const nodes: THREE.Vector3[] = [];
    for (let i = 0; i < nodeCount; i++) {
      nodes.push(
        new THREE.Vector3(
          (seeded(i * 1.3) - 0.5) * 9,
          (seeded(i * 2.7) - 0.5) * 5,
          (seeded(i * 4.1) - 0.5) * 5 - 1.5,
        ),
      );
    }
    // connect each node to its 2 nearest neighbors
    const linePts: number[] = [];
    for (let i = 0; i < nodes.length; i++) {
      const dists = nodes
        .map((n, j) => ({ j, d: nodes[i].distanceTo(n) }))
        .filter((x) => x.j !== i)
        .sort((a, b) => a.d - b.d)
        .slice(0, 2);
      for (const { j } of dists) {
        linePts.push(nodes[i].x, nodes[i].y, nodes[i].z, nodes[j].x, nodes[j].y, nodes[j].z);
      }
    }
    const nodePositions = new Float32Array(nodes.length * 3);
    nodes.forEach((n, i) => {
      nodePositions[i * 3] = n.x;
      nodePositions[i * 3 + 1] = n.y;
      nodePositions[i * 3 + 2] = n.z;
    });
    return { nodePositions, linePositions: new Float32Array(linePts) };
  }, [nodeCount]);

  const nodeMat = useRef<THREE.PointsMaterial>(null);
  const lineMat = useRef<THREE.LineBasicMaterial>(null);

  useFrame((state) => {
    const p = scrollStore.progress;
    // visible window ~ SIGNAL (0.4) through SPATIAL (0.75)
    const fadeIn = smoothstep(0.38, 0.46, p);
    const fadeOut = 1 - smoothstep(0.72, 0.8, p);
    const vis = clamp(fadeIn * fadeOut);

    if (nodeMat.current) nodeMat.current.opacity = vis;
    if (lineMat.current) lineMat.current.opacity = vis * 0.35;

    if (groupRef.current) {
      groupRef.current.visible = vis > 0.01;
      const t = state.clock.elapsedTime;
      groupRef.current.rotation.y = t * 0.04 + p * 1.2;
      groupRef.current.position.z = -1 + smoothstep(0.4, 0.75, p) * 1.5;
    }
  });

  return (
    <group ref={groupRef} visible={false}>
      <points>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[nodePositions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          ref={nodeMat}
          color={p.emberBright}
          size={0.09}
          sizeAttenuation
          transparent
          opacity={0}
          depthWrite={false}
          toneMapped={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
      <lineSegments>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[linePositions, 3]} />
        </bufferGeometry>
        <lineBasicMaterial
          ref={lineMat}
          color={p.ember}
          transparent
          opacity={0}
          depthWrite={false}
          toneMapped={false}
          blending={THREE.AdditiveBlending}
        />
      </lineSegments>
    </group>
  );
}
