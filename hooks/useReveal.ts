'use client';

import { useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  REVEAL_STAGGER,
  REVEAL_START,
  VARIANTS,
  scaleDistance,
  withoutBlur,
  type RevealVariant,
} from '@/lib/motion';
import { useIsomorphicLayoutEffect } from './useIsomorphicLayoutEffect';

if (typeof window !== 'undefined') gsap.registerPlugin(ScrollTrigger);

export interface RevealOptions {
  variant?: RevealVariant;
  /** ScrollTrigger start. Defaults to `top 82%`. */
  start?: string;
  /** Seconds before the move begins. */
  delay?: number;
  /** Stagger between targets when `childSelector` matches more than one node. */
  stagger?: number;
  /**
   * Animate descendants instead of the element itself. Pass `null` to animate
   * the element. Defaults to `[data-reveal-child]` when present.
   */
  childSelector?: string | null;
  /** Play immediately on mount instead of waiting for the scroll position. */
  immediate?: boolean;
  /** Re-run every time the element re-enters the viewport. */
  repeat?: boolean;
  /**
   * Give each target its own ScrollTrigger instead of one on the container, so
   * a card still below the fold waits for its own arrival rather than riding in
   * on the group's. Only meaningful when `childSelector` matches more than one
   * node.
   */
  perChild?: boolean;
  /** Skip entirely (e.g. a page that owns its own timeline). */
  disabled?: boolean;
}

/**
 * Scroll-triggered reveal, built for progressive enhancement.
 *
 * The markup renders in its final, fully visible state — there is no
 * `opacity-0` in the CSS to get stranded by a failed script. This hook hides
 * the target in a layout effect (before the browser paints, so there is no
 * flash), then animates it back in when the section reaches the viewport.
 *
 * Under `prefers-reduced-motion` it does nothing at all, which leaves the
 * already-visible base state exactly where it is.
 */
export function useReveal<T extends HTMLElement = HTMLDivElement>(
  opts: RevealOptions = {},
) {
  const ref = useRef<T>(null);
  const {
    variant = 'rise',
    start = REVEAL_START,
    delay = 0,
    stagger = REVEAL_STAGGER,
    childSelector,
    immediate = false,
    repeat = false,
    perChild = false,
    disabled = false,
  } = opts;

  useIsomorphicLayoutEffect(() => {
    const el = ref.current;
    if (!el || disabled) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const selector =
      childSelector === null
        ? null
        : (childSelector ?? '[data-reveal-child]');
    const found = selector ? Array.from(el.querySelectorAll(selector)) : [];
    const targets: Element[] = found.length ? found : [el];

    const narrow = window.matchMedia('(max-width: 767px)').matches;
    const cheap =
      narrow || window.matchMedia('(pointer: coarse)').matches;

    const spec = VARIANTS[variant];
    let from = scaleDistance(spec.from, narrow ? 0.6 : 1);
    let to = spec.to;
    if (spec.blurs && cheap) {
      // Animated blur is the most expensive property here and reads as jank on
      // phones. Drop it and keep the movement.
      from = withoutBlur(from);
      to = withoutBlur(to);
    }

    const toggleActions = repeat
      ? 'play reverse play reverse'
      : 'play none none none';
    const each = perChild && !immediate && targets.length > 1;

    // Read the row grouping off the layout before anything is transformed:
    // `offsetTop` ignores transforms, a bounding rect does not, and `from` is
    // about to scale and shift every one of these.
    const seatsTaken = new Map<number, number>();
    const seat = targets.map((t) => {
      const top = (t as HTMLElement).offsetTop;
      const taken = seatsTaken.get(top) ?? 0;
      seatsTaken.set(top, taken + 1);
      return taken;
    });

    const ctx = gsap.context(() => {
      gsap.set(targets, from);

      if (each) {
        // One trigger per card, so a card below the fold waits for its own
        // arrival instead of riding in on the container's. The stagger is spent
        // *within a row*, not across the flat index: the rows enter at
        // different moments anyway, so a flat index would only park the first
        // card of row two behind the last card of row one and call that a delay.
        targets.forEach((t, i) => {
          gsap.to(t, {
            ...to,
            delay: delay + seat[i] * stagger,
            clearProps: 'filter,clipPath',
            scrollTrigger: { trigger: t, start, toggleActions },
          });
        });
        return;
      }

      gsap.to(targets, {
        ...to,
        delay,
        stagger: targets.length > 1 ? stagger : 0,
        // Guarantees the resting state is a clean, unstyled element.
        clearProps: 'filter,clipPath',
        ...(immediate
          ? {}
          : { scrollTrigger: { trigger: el, start, toggleActions } }),
      });
    }, el);

    // `revert()` restores every inline style this context wrote and kills its
    // ScrollTriggers, so route changes cannot leave triggers piling up.
    return () => ctx.revert();
  }, [variant, start, delay, stagger, childSelector, immediate, repeat, perChild, disabled]);

  return ref;
}
