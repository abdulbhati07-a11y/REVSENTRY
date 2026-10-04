import type { Metadata } from 'next';
import { canonical } from '@/lib/seo';

/**
 * /login — the sign-in screen.
 *
 * This exists because the page is a client component (`'use client'`) and
 * client components cannot export `metadata`. A server layout is the supported
 * way to attach it.
 *
 * Left indexable on purpose, matching /signup. What it needed was metadata of
 * its own — inheriting the root layout meant it shipped the homepage's exact
 * title and description, which is duplication across three URLs once /pricing
 * and /signup are counted.
 *
 * The description names what is actually behind the form, so the snippet
 * describes the destination rather than restating the marketing line.
 *
 * This layout only forwards `children`; it adds no element, class or style, so
 * the page renders exactly as it did.
 */
export const metadata: Metadata = {
  title: 'REVSENTRY — Sign in',
  description:
    'Sign in to REVSENTRY to see live revenue signals, recent alerts and the health of your connected Shopify stores.',
  ...canonical('/login'),
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
