'use client';

import { useEffect, useLayoutEffect } from 'react';

/**
 * `useLayoutEffect` on the client, `useEffect` on the server.
 *
 * Motion setup must run *before* the browser paints: every reveal starts from a
 * visible base state in CSS (so the content is readable with JS disabled or
 * broken) and GSAP hides it again as the first frame is composed. Doing that in
 * `useEffect` would flash the final state for one frame; `useLayoutEffect` does
 * not. The indirection exists only to silence React's SSR warning.
 */
export const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;
