/**
 * The REVSENTRY mark.
 *
 * The product in one glyph: revenue runs flat, falls off a cliff, and the sentry
 * ring locks onto where it landed. The same drawing is the favicon, the iOS
 * touch icon, and the Shopify app icon in `brand/` — one mark at every size,
 * rather than a "full" logo and a separate "compact" one that drift apart.
 *
 * Three choices worth knowing before editing it:
 *
 *   • The plateau and the terminus dot take `currentColor`, not a literal, so the
 *     mark inherits whatever colour its container sets. That is what flips it
 *     correctly between the light and dark themes for free. Only the plunge and
 *     the ring are pinned to ember, because the plunge *is* the alert.
 *   • The ring is deliberately faint. At full strength it reads as a second
 *     shape competing with the line; at low opacity it reads as a range around
 *     the point, which is what it means.
 *   • The ring is small and sits at the *end* of the plunge, so most of the line
 *     falls outside it. This is load-bearing: an earlier draft centred a larger
 *     ring on the drop, which swallowed the line whole and left an unreadable
 *     blob at 22px. If you enlarge the ring, re-render at 22px before shipping.
 *
 * Rendered `aria-hidden`: in every current placement it sits directly beside the
 * REVSENTRY wordmark, which already carries the name for screen readers.
 */
export function Logo({
  size = 22,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden
      focusable="false"
    >
      {/* healthy revenue: flat, neutral, inherits the surface */}
      <path
        d="M3.4 4.1H8.9"
        className="stroke-current"
        strokeOpacity={0.5}
        strokeWidth={2.8}
        strokeLinecap="round"
      />
      {/* the drop */}
      <path
        d="M8.9 4.1L15.9 15.1"
        className="stroke-ember"
        strokeWidth={2.8}
        strokeLinecap="round"
      />
      {/* sentry lock */}
      <circle
        cx={15.9}
        cy={15.1}
        r={5.2}
        className="stroke-ember"
        strokeOpacity={0.6}
        strokeWidth={2.3}
      />
      {/* terminus */}
      <circle cx={15.9} cy={15.1} r={2.3} className="fill-current" />
    </svg>
  );
}
