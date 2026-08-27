'use client';

/**
 * Holds the live Lenis instance so navigation can drive the *same* smooth
 * scroller the cinematic timelines are bound to.
 *
 * Why this exists: Lenis takes over the window scroll position, so a native
 * `href="#section"` jump fights it and silently does nothing. Anchor navigation
 * must go through `lenis.scrollTo()` instead. `useLenis` registers the instance
 * here on mount and clears it on teardown; `SmartLink` reads it.
 *
 * Nothing about the scroll feel changes — this only exposes the existing
 * instance to code outside the hook.
 */

import type Lenis from 'lenis';

let instance: Lenis | null = null;

export function setLenis(l: Lenis | null) {
  instance = l;
}

export function getLenis(): Lenis | null {
  return instance;
}

/**
 * Scroll to an element by id through Lenis when it is running, falling back to
 * native scrolling (reduced-motion sessions, or before Lenis boots).
 */
export function scrollToId(id: string): boolean {
  const el = document.getElementById(id);
  if (!el) return false;

  const lenis = getLenis();
  if (lenis) {
    lenis.scrollTo(el, { offset: 0 });
  } else {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  return true;
}
