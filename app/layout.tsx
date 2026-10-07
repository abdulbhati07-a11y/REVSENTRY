import type { Metadata, Viewport } from 'next';
import { Space_Grotesk, Inter } from 'next/font/google';
import { PageTransition } from '@/components/motion/PageTransition';
import { JsonLd } from '@/components/seo/JsonLd';
import { AuthProvider } from '@/components/auth/AuthProvider';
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
    The file conventions (app/favicon.ico, app/icon.svg, app/apple-icon.png) do
    emit their own link tags, but Next hardcodes the .ico one as
    `sizes="16x16"` — it cannot see inside the container, which actually holds
    16 through 256. Google's favicon guidance wants a square whose size is a
    multiple of 48, and it reads the declared size, so the generated tag is the
    one thing standing between the mark and the search result. Declaring the
    real ladder here is additive: these are the same three files, described
    accurately. The content-hashed URLs the convention would have used are not
    worth keeping at the cost of a wrong size.
  */
  icons: {
    icon: [
      { url: '/favicon.ico', type: 'image/x-icon', sizes: '48x48 96x96 128x128 256x256' },
      { url: '/icon.svg', type: 'image/svg+xml', sizes: 'any' },
    ],
    apple: [{ url: '/apple-icon.png', type: 'image/png', sizes: '180x180' }],
  },
  /*
    No `alternates.canonical` here on purpose. Metadata is inherited, so a
    canonical set at the root would be handed down to every route that does not
    override it and would point the whole site at the homepage. Each page
    declares its own via `canonical()` in lib/seo.ts.
  */
};

export const viewport: Viewport = {
  /*
    Both values of --ink-900 in app/globals.css, split by the same media query
    that switches the palette, so the mobile address bar blends into the canvas
    in either theme. Still a constant rather than runtime state — the browser
    picks the entry that matches the OS preference, so there is no toggle and
    nothing to hydrate.
  */
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#0B1110' },
    { media: '(prefers-color-scheme: light)', color: '#F3F1EA' },
  ],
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
    <html lang="en" className={`${spaceGrotesk.variable} ${inter.variable}`}>
      <body>
        {/* Organization / WebSite / SoftwareApplication — see lib/seo.ts. */}
        <JsonLd data={siteGraph()} />
        {/*
          Lives above the route tree so it survives navigation: the curtain is
          the one piece of chrome that has to outlast the page it is unveiling.
        */}
        <PageTransition />
        {/*
          Also above the route tree, and for the same reason: the session has to
          outlast a client-side navigation, or the nav would fall back to LOGIN
          every time the visitor moved between pages. `children` stays a server
          component — passing it through a client provider does not pull it into
          the client bundle, and nothing here reads the cookie, so no route is
          opted into dynamic rendering.
        */}
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
