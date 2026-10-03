import type { Metadata } from 'next';

/**
 * /account — billing and alert settings for the signed-in user.
 *
 * `noindex` is the guarantee that this route stays out of search results.
 * app/robots.ts can only ask crawlers not to *fetch* it, and a disallowed URL
 * that something else links to can still be listed in results (without its
 * content, since it was never crawled). The directive that actually removes a
 * page from the index has to come from the page itself.
 *
 * It lives in a layout rather than in page.tsx because the page is a client
 * component (`'use client'`) and client components cannot export `metadata`.
 * A server layout is the supported way to attach metadata to a client page.
 *
 * `nofollow` rides along because everything reachable from here is the private
 * half of the app: there is nothing under this route a crawler should spend
 * budget on.
 *
 * Neither flag touches the rendered page. This layout only forwards `children`,
 * adding no element, class or style, so the tree below it renders exactly as it
 * did before.
 */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
