import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/siteUrl';

/**
 * /sitemap.xml — the public pages, and only the public pages.
 *
 * Deliberately absent:
 *   • /app, /account, /alerts — the signed-in product. These are session
 *     scoped, and /account and /alerts bounce to /login when unauthenticated,
 *     so a crawler would be handed either a dead end or another page's content.
 *   • /welcome — the post-checkout landing page. Transactional and unlinked;
 *     indexing it would only put a dead end in front of a searcher.
 *   • /api/*, /_not-found and the generated icons — not pages.
 *
 * No `lastModified` and no `priority`. Nothing in this repo records when a
 * page's copy last changed, so any timestamp here would just be the build
 * clock, and a hand-picked 0.8 would be a number with nothing behind it. Both
 * fields are ignored by Google regardless, so the honest entry is the URL.
 */
const PAGES = [
  '', // the landing experience
  '/how-it-works',
  '/pricing',
  '/about',
  '/contact',
  '/support',
  '/signup',
  '/login',
  '/terms',
  '/privacy',
  '/refunds',
] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map((path) => ({ url: `${SITE_URL}${path}` }));
}
