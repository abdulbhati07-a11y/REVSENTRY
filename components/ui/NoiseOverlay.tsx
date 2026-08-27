'use client';

/**
 * SVG fractal-noise film grain, rendered once as a data-driven overlay.
 * Sits above the canvas but below the cursor. Cheap and GPU-composited.
 */
export function NoiseOverlay() {
  return (
    <>
      <div className="grain" aria-hidden>
        <svg className="h-full w-full" xmlns="http://www.w3.org/2000/svg">
          <filter id="qevylox-noise">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.82"
              numOctaves="3"
              stitchTiles="stitch"
            />
            <feColorMatrix type="saturate" values="0" />
          </filter>
          <rect width="100%" height="100%" filter="url(#qevylox-noise)" />
        </svg>
      </div>
      <div className="vignette" aria-hidden />
    </>
  );
}
