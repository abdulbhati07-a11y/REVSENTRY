'use client';

import { useCallback } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { scrollToId } from '@/lib/lenisStore';

/**
 * The one link primitive the whole site navigates through.
 *
 * It exists because three link shapes each failed in a different way:
 *   - `#section` and `/#section` — Lenis owns the window scroll position, so a
 *     native hash jump fights it and nothing moves. Routed through
 *     `lenis.scrollTo()` instead.
 *   - `/pricing`, `/login` as plain `<a>` — full document reload, which tore
 *     down the scroller and re-downloaded the bundle. Now client-side routed.
 *   - a cross-page hash (`/#system` while on `/pricing`) — needs the route push
 *     first, then the scroll once the target section has mounted.
 *
 * Visual output is a plain anchor/Link with whatever classes the caller passes,
 * so nothing about the design or scroll feel changes.
 */
export function SmartLink({
  href,
  children,
  className,
  onNavigate,
  ...rest
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
  onNavigate?: () => void;
} & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href'>) {
  const pathname = usePathname();
  const router = useRouter();

  // Split "/path#hash" into its parts. "#hash" alone means "this page".
  const hashIndex = href.indexOf('#');
  const hasHash = hashIndex !== -1;
  const path = hasHash ? href.slice(0, hashIndex) : href;
  const hash = hasHash ? href.slice(hashIndex + 1) : '';
  const targetPath = path === '' ? pathname : path;
  const samePage = targetPath === pathname;

  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>) => {
      // Let the browser handle modified clicks (new tab, download, etc.).
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      if (!hasHash) {
        onNavigate?.();
        return; // plain route — next/link handles it
      }

      e.preventDefault();
      onNavigate?.();

      if (samePage) {
        // Already here: scroll through Lenis so the cinematic timelines follow.
        if (!scrollToId(hash)) window.location.hash = hash;
        return;
      }

      // Different page: route first, then scroll once the section has mounted.
      router.push(targetPath || '/');
      let tries = 0;
      const tick = () => {
        if (scrollToId(hash) || tries > 40) return;
        tries += 1;
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    },
    [hasHash, hash, samePage, targetPath, router, onNavigate],
  );

  return (
    <Link href={href} className={className} onClick={handleClick} {...rest}>
      {children}
    </Link>
  );
}
