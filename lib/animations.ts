/**
 * Shared animation helpers + easing constants for GSAP timelines.
 * Keeping easings centralized guarantees a consistent cinematic feel.
 */

export const EASE = {
  cinematic: 'power3.out',
  expo: 'expo.out',
  smooth: 'power2.inOut',
  soft: 'sine.inOut',
  /**
   * Deliberately overshoots the resting value and settles back onto it. Used
   * only on transforms and opacity, never on `filter` — a negative blur radius
   * is invalid CSS, so an overshooting ease would blank the property for the
   * frames it spends below zero.
   */
  pop: 'back.out(1.6)',
} as const;

/** Split a string into words wrapped in spans for masked reveals. */
export function splitWords(text: string): string {
  return text
    .split(' ')
    .map(
      (w) =>
        `<span class="reveal-word"><span class="reveal-word-inner">${w}</span></span>`,
    )
    .join(' ');
}

/**
 * Standard scroll-linked defaults for a pinned cinematic section.
 * scrub gives the "heavy camera" feel; a small number keeps it responsive.
 */
export const SCRUB = 1.1;

/** Common ScrollTrigger config for a pinned full-viewport scene. */
export function pinnedTrigger(trigger: Element, end = '+=140%') {
  return {
    trigger,
    start: 'top top',
    end,
    scrub: SCRUB,
    pin: true,
    anticipatePin: 1,
  } as const;
}
