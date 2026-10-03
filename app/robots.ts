import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/siteUrl';

/**
 * /robots.txt
 *
 * The disallow list is the private half of the site: the authenticated product
 * (/app, /account, /alerts), the post-checkout landing (/welcome), and the API.
 * Everything else stays open, and app/sitemap.ts is what crawlers are pointed
 * at for the pages worth indexing.
 *
 * The paths are written without a trailing slash on purpose — in robots.txt a
 * path is a prefix, so `/account` covers `/account` and anything nested under
 * it in one line. One knock-on: `/app` is also a prefix of `/apple-icon.png`,
 * so that asset is skipped too. It is an icon with nothing to index, which is
 * cheaper than relying on the `$` anchor that not every crawler implements.
 *
 * Note that a disallow prevents crawling, not indexing: a URL that other sites
 * link to can still appear in results without its content. If the product
 * routes should be kept out of the index outright, they want a `noindex` in
 * their own metadata as well.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/api/', '/app', '/account', '/alerts', '/welcome'],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
