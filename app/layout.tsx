import type { Metadata, Viewport } from 'next';
import { Space_Grotesk, Inter } from 'next/font/google';
import { PageTransition } from '@/components/motion/PageTransition';
import { JsonLd } from '@/components/seo/JsonLd';
import { SITE_URL } from '@/lib/siteUrl';
import { SITE_TITLE, SITE_DESCRIPTION, siteGraph } from '@/lib/seo';
import './globals.css';

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-space-grotesk',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  weight: ['300', '400', '500'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata: Metadata = {
  /*
    Without this, every relative URL in metadata is emitted verbatim: the
    canonical on each page would render as `href="/about"` and og:image as a
    path no social crawler can fetch. Next needs the origin to make them
    absolute, and this is the one place it can come from.
  */
  metadataBase: new URL(SITE_URL),
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  keywords: ['Shopify', 'revenue monitoring', 'ecommerce analytics', 'conversion alerts', 'SaaS'],
  authors: [{ name: 'REVSENTRY' }],
  openGraph: {
    title: SITE_TITLE,
    description:
      'Revenue intelligence for Shopify. Detect the drop. Know the cause. Move before it costs you.',
    type: 'website',
    url: '/',
    siteName: 'REVSENTRY',
    locale: 'en_US',
    // og:image is not listed here — app/opengraph-image.png is picked up by
    // Next's file convention and emitted with a content-hashed URL, so the
    // card can be replaced without anything in this file changing.
  },
  twitter: {
    // `summary_large_image` is what shows the 1200×630 card rather than a
    // thumbnail beside the text.
    card: 'summary_large_image',
  },
  /*
    No `alternates.canonical` here on purpose. Metadata is inherited, so a
    canonical set at the root would be handed down to every route that does not
    override it and would point the whole site at the homepage. Each page
    declares its own via `canonical()` in lib/seo.ts.
  */
};

export const viewport: Viewport = {
  themeColor: '#211109',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${spaceGrotesk.variable} ${inter.variable}`} suppressHydrationWarning>
      <body>
        {/*
          Applies the saved theme to <html> before first paint, so there's no
          flash of the wrong palette on reload. Default is dark.
          Kept as a raw inline script (not a component) so it runs
          ahead of hydration; that's why <html> carries suppressHydrationWarning.
          Also syncs <meta name="theme-color"> to the resolved theme so browser
          chrome follows the toggle; the two colour literals below mirror
          THEME_COLOR in lib/themeStore.ts and must stay in step.
        */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){try{var t=localStorage.getItem('revsentry-theme');var d=(t==='light'||t==='dark')?t:'dark';document.documentElement.dataset.theme=d;var m=document.querySelector('meta[name=\"theme-color\"]');if(m)m.setAttribute('content',d==='light'?'#f2ebe0':'#211109');}catch(e){document.documentElement.dataset.theme='dark';}})();",
          }}
        />
        {/* Organization / WebSite / SoftwareApplication — see lib/seo.ts. */}
        <JsonLd data={siteGraph()} />
        {/*
          Lives above the route tree so it survives navigation: the curtain is
          the one piece of chrome that has to outlast the page it is unveiling.
        */}
        <PageTransition />
        {children}
      </body>
    </html>
  );
}
