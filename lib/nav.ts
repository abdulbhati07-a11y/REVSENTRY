/**
 * Which navigation entry, if any, is the page the visitor is on.
 *
 * Split out of the components because three of them need the same answer — the
 * landing `Navbar`, the inner-page `PageShell`, and the mobile panel — and the
 * matching rules are exactly the kind of thing that drifts when it is written
 * out three times.
 */

/**
 * The route part of a nav href, with any `#hash` dropped.
 *
 * `NAV_LINKS` carries one href that is not a route at all: PLATFORM points at
 * `/#system`, a section of the landing page. Stripping the hash is what lets
 * that entry light up on `/` the way the others light up on their own routes.
 * A bare `#system` means "this page", so it resolves to the route you are
 * already on.
 */
export function navPath(pathname: string, href: string): string {
  const hash = href.indexOf('#');
  return (hash === -1 ? href : href.slice(0, hash)) || pathname;
}

/**
 * Exact match, or a path the href is a prefix of.
 *
 * Deliberately not a bare `startsWith`: `/about` must not claim `/about-us` if
 * that ever ships, but `/pricing` should still claim `/pricing/enterprise`.
 * The root is its own case, because every path starts with `/`.
 */
export function isCurrentPath(pathname: string, href: string): boolean {
  const path = navPath(pathname, href);
  if (path === '/') return pathname === '/';
  return pathname === path || pathname.startsWith(path + '/');
}
