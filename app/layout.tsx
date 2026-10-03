import type { Metadata, Viewport } from 'next';
import { Space_Grotesk, Inter } from 'next/font/google';
import { PageTransition } from '@/components/motion/PageTransition';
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
  title: 'REVSENTRY — Never Miss a Drop',
  description:
    'REVSENTRY watches your Shopify revenue, conversion, refunds and ad spend around the clock — detecting drops the moment they start and explaining the likely cause before they cost real money.',
  keywords: ['Shopify', 'revenue monitoring', 'ecommerce analytics', 'conversion alerts', 'SaaS'],
  authors: [{ name: 'REVSENTRY' }],
  openGraph: {
    title: 'REVSENTRY — Never Miss a Drop',
    description:
      'Revenue intelligence for Shopify. Detect the drop. Know the cause. Move before it costs you.',
    type: 'website',
  },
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
          flash of the wrong palette on reload. Default is dark — byte-identical
          to before. Kept as a raw inline script (not a component) so it runs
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
