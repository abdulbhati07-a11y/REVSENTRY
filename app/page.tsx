import type { Metadata } from 'next';
import { Experience } from '@/components/Experience';
import { canonical } from '@/lib/seo';

/**
 * The landing page itself has no copy of its own — everything lives in
 * components/Experience.tsx — but it does need to say which URL is the
 * canonical one, since it is the page most likely to be reached through a
 * variant address (`/?utm_source=…`, a trailing slash, the www host).
 */
export const metadata: Metadata = {
  ...canonical('/'),
};

export default function Page() {
  return <Experience />;
}
