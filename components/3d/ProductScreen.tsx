'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { METRICS } from '@/lib/constants';
import { seeded } from '@/lib/utils';
import { DARK as P, withAlpha } from '@/lib/palette';

/**
 * The laptop screen, drawn onto a CanvasTexture. We paint a faithful REVSENTRY
 * dashboard (sidebar, KPI row, revenue chart, activity) with the real palette,
 * so the 3D device shows genuine-looking product UI that always renders
 * correctly regardless of camera angle or device tier. A live scanline + blip
 * keep it feeling active. The crisp, interactive DOM dashboard lives in the
 * SYSTEM section; this is its in-world reflection.
 */
export function ProductScreen({ width, height }: { width: number; height: number }) {
  const scanRef = useRef<THREE.Mesh>(null);

  const { texture, canvas, ctx } = useMemo(() => {
    const W = 1024;
    const H = Math.round((height / width) * W);
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d')!;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return { texture, canvas, ctx };
  }, [width, height]);

  // Draw the static dashboard once (redrawn only if size changes).
  useMemo(() => {
    const W = canvas.width;
    const H = canvas.height;
    // Painted from the JS palette (lib/palette.ts), which mirrors the tokens in
    // app/globals.css by hand — canvas 2D resolves neither a custom property nor
    // var(), so these cannot come from CSS. Stays on the DARK palette in both
    // themes: this is a dark app UI mounted in a dark device.
    const ember = P.ember;
    const emberB = P.emberBright;
    const bone = P.bone;
    const soft = P.boneSoft;
    const mute = P.boneMute;

    // background
    ctx.fillStyle = P.ink900;
    ctx.fillRect(0, 0, W, H);
    const grad = ctx.createRadialGradient(W * 0.7, H * 0.1, 0, W * 0.7, H * 0.1, W * 0.7);
    grad.addColorStop(0, withAlpha(ember, 0.06));
    grad.addColorStop(1, withAlpha(ember, 0));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    const pad = 34;
    const sidebarW = 150;

    // sidebar
    ctx.fillStyle = withAlpha(bone, 0.015);
    ctx.fillRect(0, 0, sidebarW, H);
    ctx.strokeStyle = withAlpha(bone, 0.06);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(sidebarW, 0);
    ctx.lineTo(sidebarW, H);
    ctx.stroke();

    // brand
    ctx.fillStyle = ember;
    ctx.fillRect(24, 30, 12, 12);
    ctx.fillStyle = bone;
    ctx.font = '700 18px "Space Grotesk", sans-serif';
    ctx.fillText('REVSENTRY', 44, 42);

    // nav items
    const nav = ['Overview', 'Revenue', 'Conversion', 'Refunds', 'Alerts'];
    ctx.font = '400 14px Inter, sans-serif';
    nav.forEach((item, i) => {
      const y = 90 + i * 34;
      if (i === 0) {
        ctx.fillStyle = withAlpha(ember, 0.1);
        ctx.fillRect(18, y - 16, sidebarW - 36, 26);
        ctx.fillStyle = bone;
      } else {
        ctx.fillStyle = soft;
      }
      ctx.fillText(item, 30, y);
    });

    // status bottom
    ctx.fillStyle = mute;
    ctx.font = '500 9px "Space Grotesk", monospace';
    ctx.fillText('SYSTEM STATUS', 24, H - 46);
    ctx.fillStyle = ember;
    ctx.beginPath();
    ctx.arc(28, H - 26, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = bone;
    ctx.fillText('OPERATIONAL', 40, H - 22);

    // ---- main area ----
    const mainX = sidebarW + pad;
    const mainW = W - mainX - pad;

    // topbar
    ctx.fillStyle = mute;
    ctx.font = '500 10px "Space Grotesk", monospace';
    ctx.fillText('OVERVIEW', mainX, 40);
    ctx.fillStyle = bone;
    ctx.font = '600 20px "Space Grotesk", sans-serif';
    ctx.fillText('Revenue Intelligence', mainX, 66);
    ctx.strokeStyle = withAlpha(bone, 0.06);
    ctx.beginPath();
    ctx.moveTo(mainX, 86);
    ctx.lineTo(mainX + mainW, 86);
    ctx.stroke();

    // KPI row
    const kpiY = 108;
    const kpiH = 92;
    const gap = 14;
    const kpiW = (mainW - gap * 3) / 4;
    METRICS.forEach((m, i) => {
      const x = mainX + i * (kpiW + gap);
      ctx.fillStyle = withAlpha(bone, 0.015);
      roundRect(ctx, x, kpiY, kpiW, kpiH, 6);
      ctx.fill();
      ctx.strokeStyle = withAlpha(bone, 0.06);
      roundRect(ctx, x, kpiY, kpiW, kpiH, 6);
      ctx.stroke();
      // dot
      ctx.fillStyle = withAlpha(ember, 0.5);
      ctx.beginPath();
      ctx.arc(x + kpiW - 14, kpiY + 14, 2.5, 0, Math.PI * 2);
      ctx.fill();
      // label
      ctx.fillStyle = mute;
      ctx.font = '500 9px "Space Grotesk", monospace';
      ctx.fillText(m.label, x + 14, kpiY + 26);
      // value
      ctx.fillStyle = bone;
      ctx.font = '700 28px "Space Grotesk", sans-serif';
      ctx.fillText(m.value, x + 14, kpiY + 64);
      // delta
      ctx.fillStyle = emberB;
      ctx.font = '500 11px Inter, sans-serif';
      ctx.fillText('▲ ' + m.delta, x + 14, kpiY + 82);
    });

    // chart panel
    const chY = kpiY + kpiH + gap;
    const chH = H - chY - pad;
    const chW = mainW * 0.64;
    ctx.fillStyle = withAlpha(bone, 0.015);
    roundRect(ctx, mainX, chY, chW, chH, 6);
    ctx.fill();
    ctx.strokeStyle = withAlpha(bone, 0.06);
    roundRect(ctx, mainX, chY, chW, chH, 6);
    ctx.stroke();
    ctx.fillStyle = soft;
    ctx.font = '500 9px "Space Grotesk", monospace';
    ctx.fillText('REVENUE VELOCITY · 30D', mainX + 16, chY + 24);
    ctx.fillStyle = emberB;
    ctx.textAlign = 'right';
    ctx.fillText('-8.4%', mainX + chW - 16, chY + 24);
    ctx.textAlign = 'left';

    // chart line
    const gx = mainX + 16;
    const gw = chW - 32;
    const gy = chY + 44;
    const gh = chH - 60;
    const pts: [number, number][] = [];
    const n = 46;
    let acc = 0.5;
    for (let i = 0; i < n; i++) {
      acc += (seeded(i * 1.7 + 3) - 0.5) * 0.2;
      acc = Math.max(0.2, Math.min(0.9, acc));
      let v = acc + (i / n) * 0.2;
      if (i > n * 0.72) v -= ((i - n * 0.72) / n) * 1.4;
      v = Math.max(0.1, Math.min(0.95, v));
      pts.push([gx + (i / (n - 1)) * gw, gy + (1 - v) * gh]);
    }
    // area fill
    const fill = ctx.createLinearGradient(0, gy, 0, gy + gh);
    fill.addColorStop(0, withAlpha(ember, 0.28));
    fill.addColorStop(1, withAlpha(ember, 0));
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    pts.forEach((p) => ctx.lineTo(p[0], p[1]));
    ctx.lineTo(pts[pts.length - 1][0], gy + gh);
    ctx.lineTo(pts[0][0], gy + gh);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    // line
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    pts.forEach((p) => ctx.lineTo(p[0], p[1]));
    ctx.strokeStyle = emberB;
    ctx.lineWidth = 2;
    ctx.stroke();
    // end dot
    const last = pts[pts.length - 1];
    ctx.fillStyle = emberB;
    ctx.beginPath();
    ctx.arc(last[0], last[1], 4, 0, Math.PI * 2);
    ctx.fill();

    // activity panel
    const acX = mainX + chW + gap;
    const acW = mainW - chW - gap;
    ctx.fillStyle = withAlpha(bone, 0.015);
    roundRect(ctx, acX, chY, acW, chH, 6);
    ctx.fill();
    ctx.strokeStyle = withAlpha(bone, 0.06);
    roundRect(ctx, acX, chY, acW, chH, 6);
    ctx.stroke();
    ctx.fillStyle = soft;
    ctx.font = '500 9px "Space Grotesk", monospace';
    ctx.fillText('ACTIVITY', acX + 14, chY + 24);
    const rows = [
      ['09:42', 'ALERT', true],
      ['09:41', 'AUTO', false],
      ['09:41', 'AI', false],
      ['09:40', 'SYNC', false],
    ] as const;
    rows.forEach((r, i) => {
      const y = chY + 48 + i * 26;
      ctx.fillStyle = r[2] ? ember : withAlpha(bone, 0.3);
      ctx.beginPath();
      ctx.arc(acX + 18, y, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = mute;
      ctx.font = '500 8px "Space Grotesk", monospace';
      ctx.fillText(r[0], acX + 28, y + 3);
      ctx.fillStyle = r[2] ? emberB : soft;
      ctx.fillText(r[1], acX + 64, y + 3);
    });

    texture.needsUpdate = true;
  }, [canvas, ctx, texture]);

  // animated scanline overlay (separate mesh so we don't repaint the canvas)
  useFrame((state) => {
    if (scanRef.current) {
      const t = state.clock.elapsedTime;
      scanRef.current.position.y = ((t * 0.25) % 1) * height - height / 2;
      const mat = scanRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.05 + Math.sin(t * 3) * 0.02;
    }
  });

  return (
    <group>
      <mesh>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>

      {/* moving scanline */}
      <mesh ref={scanRef} position={[0, 0, 0.002]}>
        <planeGeometry args={[width, height * 0.04]} />
        <meshBasicMaterial color={P.emberBright} transparent opacity={0.05} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>

      {/* forward glow spill */}
      <mesh position={[0, 0, 0.02]} scale={[1.08, 1.12, 1]}>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial color={P.ember} transparent opacity={0.03} toneMapped={false} depthWrite={false} />
      </mesh>
    </group>
  );
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
