import type { Metadata } from 'next';
import { canonical } from '@/lib/seo';

/**
 * /signup — the account creation screen.
 *
 * This exists because the page is a client component (`'use client'`) and
 * client components cannot export `metadata`. A server layout is the supported
 * way to attach it.
 *
 * Left indexable on purpose: signing up is a real destination someone may
 * search for. What it needed was metadata of its own — inheriting the root
 * layout meant it shipped the homepage's exact title and description, and
 * Google treats identical metadata across distinct URLs as duplication.
 *
 * The trial terms below are the ones app/terms/page.tsx §5 and
 * app/refunds/page.tsx §2 actually state, so the claim in a search result
 * matches the claim in the contract.
 *
 * This layout only forwards `children`; it adds no element, class or style, so
 * the page renders exactly as it did.
 */
export const metadata: Metadata = {
  title: 'REVSENTRY — Start your free trial',
  description:
    'Create your REVSENTRY account and connect your Shopify store. Every plan starts with a 7-day free trial — no charge during it, and cancel any time.',
  ...canonical('/signup'),
};

export default function SignupLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
