'use client';

import { useRef } from 'react';
import { gsap } from 'gsap';
import { useMousePosition } from '@/hooks/useMousePosition';
import { useIsomorphicLayoutEffect } from '@/hooks/useIsomorphicLayoutEffect';

/**
 * Pointer-driven backdrop for the two auth screens.
 *
 * These pages have no scroll to animate against, so the depth comes from the
 * cursor instead: three planes drift by different amounts as the pointer moves.
 * The two variants are deliberately different scenes — `signin` is a locked
 * targeting ring, `create` is an opening aperture — so login and signup do not
 * read as the same page twice.
 *
 * Nothing here is interactive or announced, and on touch devices or under
 * reduced motion the layers simply sit still.
 */
export function AuthAtmosphere({ variant }: { variant: 'signin' | 'create' }) {
  const root = useRef<HTMLDivElement>(null);
  const pointer = useMousePosition();

  useIsomorphicLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    if (
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      window.matchMedia('(pointer: coarse)').matches
    ) {
      return;
    }

    const layers = Array.from(el.querySelectorAll<HTMLElement>('[data-plane]'));
    const ctx = gsap.context(() => {
      // One entrance for the whole scene, then the pointer takes over.
      gsap.fromTo(
        layers,
        { opacity: 0, scale: 0.9 },
        {
          opacity: 1,
          scale: 1,
          duration: 1.6,
          ease: 'expo.out',
          stagger: 0.12,
          delay: 0.1,
        },
      );

      const setters = layers.map((node) => ({
        x: gsap.quickTo(node, 'x', { duration: 1.1, ease: 'power3.out' }),
        y: gsap.quickTo(node, 'y', { duration: 1.1, ease: 'power3.out' }),
        depth: Number(node.dataset.plane ?? 1),
      }));

      const tick = () => {
        const { nx, ny } = pointer.current;
        for (const s of setters) {
          s.x(nx * 26 * s.depth);
          s.y(ny * 26 * s.depth);
        }
      };
      gsap.ticker.add(tick);
      return () => gsap.ticker.remove(tick);
    }, el);

    return () => ctx.revert();
  }, [pointer]);

  const ring = variant === 'signin';

  return (
    <div
      ref={root}
      className="pointer-events-none absolute inset-0 grid place-items-center overflow-hidden"
      aria-hidden
    >
      {/* Every plane occupies the same grid cell, so it is centred by layout.
          GSAP owns each plane's transform — hence no translate utilities here. */}
      <div
        data-plane="0.4"
        className="h-[42rem] w-[42rem] [grid-area:1/1]"
        style={{
          background:
            'radial-gradient(45% 45% at 50% 50%, rgb(var(--ember-rgb) / 0.12), transparent 70%)',
        }}
      />

      {ring ? (
        <>
          <div
            data-plane="1"
            className="h-[26rem] w-[26rem] rounded-full border border-ember/15 [grid-area:1/1]"
          />
          <div
            data-plane="1.8"
            className="h-[16rem] w-[16rem] rounded-full border border-dashed border-bone/[0.06] [grid-area:1/1]"
          />
        </>
      ) : (
        <>
          <div
            data-plane="1"
            className="grid-hairlines h-[34rem] w-[34rem] opacity-70 [grid-area:1/1]"
          />
          <div data-plane="1.8" className="h-[13rem] w-[13rem] [grid-area:1/1]">
            <div className="h-full w-full rotate-45 border border-ember/20" />
          </div>
        </>
      )}
    </div>
  );
}
