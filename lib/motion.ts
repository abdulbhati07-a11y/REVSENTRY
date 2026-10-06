/**
 * The shared cinematic motion vocabulary for the non-landing pages.
 *
 * The landing experience defines the house style — `expo.out` easing, ~1.1s
 * moves, 0.08s staggers, masked words rising 115% from behind a clip, heavy
 * scrub values for scroll-linked cameras. This module encodes that same
 * vocabulary as reusable variants so every inner page feels like it was cut by
 * the same editor, without importing (or altering) a single landing timeline.
 *
 * Nothing here is used by the landing page.
 */

import { EASE } from './animations';

export type RevealVariant =
  | 'rise'
  | 'fade'
  | 'mask'
  | 'scale'
  | 'blur'
  | 'pop'
  | 'slide-left'
  | 'slide-right'
  | 'depth'
  | 'cinematic-panel';

export interface VariantSpec {
  /** Starting state GSAP sets before the first paint. */
  from: gsap.TweenVars;
  /** Resting state — always fully visible, never a partial opacity. */
  to: gsap.TweenVars;
  /** Whether `from` uses `filter: blur()`, which is dropped on weak devices. */
  blurs?: boolean;
}

/**
 * Distances are expressed in px/percent at desktop scale; `scaleDistance`
 * shrinks them on small screens so a reveal never pushes content off-canvas or
 * turns into a long, sluggish slide on a phone.
 */
export const VARIANTS: Record<RevealVariant, VariantSpec> = {
  rise: {
    from: { yPercent: 16, opacity: 0 },
    to: { yPercent: 0, opacity: 1, duration: 1.1, ease: EASE.expo },
  },
  fade: {
    from: { opacity: 0 },
    to: { opacity: 1, duration: 1, ease: EASE.cinematic },
  },
  mask: {
    from: { clipPath: 'inset(0% 0% 100% 0%)', yPercent: 8, opacity: 1 },
    to: {
      clipPath: 'inset(0% 0% 0% 0%)',
      yPercent: 0,
      opacity: 1,
      duration: 1.2,
      ease: EASE.expo,
    },
  },
  scale: {
    from: { scale: 0.94, opacity: 0 },
    to: { scale: 1, opacity: 1, duration: 1.15, ease: EASE.expo },
  },
  blur: {
    from: { filter: 'blur(14px)', opacity: 0, scale: 1.02 },
    to: { filter: 'blur(0px)', opacity: 1, scale: 1, duration: 1.2, ease: EASE.cinematic },
    blurs: true,
  },
  /**
   * A card arriving on its own: it grows into place and settles with a small
   * overshoot, rather than sliding up. Pair it with `perChild` so neighbouring
   * cards are not dragged into the same beat. No blur — `EASE.pop` overshoots,
   * and a blur radius below zero is invalid CSS.
   */
  pop: {
    from: { scale: 0.88, y: 34, opacity: 0 },
    to: { scale: 1, y: 0, opacity: 1, duration: 0.9, ease: EASE.pop },
  },
  'slide-left': {
    from: { x: -56, opacity: 0 },
    to: { x: 0, opacity: 1, duration: 1.1, ease: EASE.expo },
  },
  'slide-right': {
    from: { x: 56, opacity: 0 },
    to: { x: 0, opacity: 1, duration: 1.1, ease: EASE.expo },
  },
  depth: {
    from: { y: 64, scale: 0.965, opacity: 0, filter: 'blur(10px)' },
    to: {
      y: 0,
      scale: 1,
      opacity: 1,
      filter: 'blur(0px)',
      duration: 1.25,
      ease: EASE.cinematic,
    },
    blurs: true,
  },
  'cinematic-panel': {
    from: { y: 60, z: -100, rotationX: -8, scale: 0.95, opacity: 0, filter: 'blur(10px)' },
    to: {
      y: 0,
      z: 0,
      rotationX: 0,
      scale: 1,
      opacity: 1,
      filter: 'blur(0px)',
      duration: 1.4,
      ease: EASE.cinematic,
    },
    blurs: true,
  },
};

/** Default ScrollTrigger start for a section reveal — matches useWordReveal. */
export const REVEAL_START = 'top 82%';

/** Stagger used when a group of siblings reveals together. */
export const REVEAL_STAGGER = 0.08;

/** Scale reveal travel down on small screens. */
export function scaleDistance(vars: gsap.TweenVars, factor: number): gsap.TweenVars {
  if (factor === 1) return vars;
  const out: gsap.TweenVars = { ...vars };
  for (const key of ['x', 'y', 'yPercent', 'xPercent'] as const) {
    const v = out[key];
    if (typeof v === 'number') out[key] = v * factor;
  }
  return out;
}

/** Strip blur from a starting state — cheap-device and Safari-friendly path. */
export function withoutBlur(vars: gsap.TweenVars): gsap.TweenVars {
  if (!('filter' in vars)) return vars;
  const out: gsap.TweenVars = { ...vars };
  delete out.filter;
  return out;
}
