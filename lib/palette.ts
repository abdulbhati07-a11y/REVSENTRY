/**
 * The WebGL half of the site palette.
 *
 * three.js colours and canvas 2D `fillStyle` are real colour values resolved by
 * the GPU and the canvas, not by the CSS engine — so neither `var()` nor a
 * custom property reaches them. That means the 3D scene cannot simply read the
 * tokens the DOM reads, and these hexes have to be kept in step with
 * `:root` in app/globals.css **by hand**.
 *
 * This is the one place that duplication is allowed to exist, and it is
 * deliberate: the alternative is a runtime read of `getComputedStyle` on every
 * colour of every frame, which would put a style flush in the render loop to
 * save a copy-paste. When the CSS values move, these must move with them.
 *
 * Which theme applies is decided by `useMediaQuery('(prefers-color-scheme:
 * light)')` at each call site — the same signal the CSS media query follows, so
 * the two layers cannot disagree.
 */
export interface Palette {
  /** Page ground. Also the scene's fog and clear colour — see Environment.tsx. */
  ink900: string;
  ink800: string;
  ink700: string;
  bone: string;
  boneSoft: string;
  boneMute: string;
  /** Primary accent, used as a solid fill / emissive element. */
  ember: string;
  /** The accent step tuned to read as *text on the current ground*. */
  emberBright: string;
  emberDeep: string;
  emberFg: string;
  ai: string;
  gold: string;
}

/** Mirrors the `:root` block in app/globals.css. */
export const DARK: Palette = {
  ink900: '#0B1110',
  ink800: '#10201D',
  ink700: '#142521',
  bone: '#F3F1EA',
  boneSoft: '#B8C9BE',
  boneMute: '#9AA8A1',
  ember: '#2FAE91',
  emberBright: '#57CFB2',
  emberDeep: '#1B7A63',
  emberFg: '#0B1110',
  ai: '#9B8AFB',
  gold: '#D8B56A',
};

/** Mirrors the `@media (prefers-color-scheme: light)` override. */
export const LIGHT: Palette = {
  ink900: '#F3F1EA',
  ink800: '#FFFFFF',
  ink700: '#FAF8F3',
  bone: '#101716',
  boneSoft: '#3C4644',
  boneMute: '#5F6B66',
  ember: '#238F79',
  emberBright: '#1B7563',
  emberDeep: '#145C4E',
  emberFg: '#101716',
  ai: '#6658C7',
  gold: '#B58E3F',
};

/** Pick the palette for a resolved `prefers-color-scheme: light` query. */
export function paletteFor(light: boolean): Palette {
  return light ? LIGHT : DARK;
}

/**
 * `withAlpha('#2FAE91', 0.06)` -> `'rgba(47,174,145,0.06)'`.
 *
 * Canvas 2D `fillStyle` takes a real colour string and resolves nothing — it
 * cannot read a token, and unlike SVG presentation attributes it cannot resolve
 * `var()` either — so the translucent washes on the device screen are built
 * from the palette here rather than written as literals.
 */
export function withAlpha(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}
