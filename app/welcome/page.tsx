import type { Metadata } from 'next';
import Link from 'next/link';
import { PageShell, PageHeading } from '@/components/ui/PageShell';
import { GlassPanel } from '@/components/ui/GlassPanel';

/**
 * `noindex` closes the last gap in the private half of the site. This route was
 * already listed in app/robots.ts, but a disallow only asks crawlers not to
 * fetch — a disallowed URL that something else links to can still be listed in
 * results, just without its content. The directive that removes it has to come
 * from the page.
 *
 * `nofollow` comes with it: the page is a checkout receipt, and there is nothing
 * here a crawler should follow.
 *
 * Only `robots` is set. Title and description stay inherited from the root
 * layout, so nothing about how this page renders or describes itself changes.
 */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

/**
 * Checkout return page — where Paddle sends a customer after a successful
 * payment (settings.successUrl in components/pricing/PricingTiers.tsx).
 *
 * It deliberately makes no claim about the subscription itself. What this page
 * knows is that Paddle completed a checkout; whether the plan on the account has
 * changed is the webhook's business (lib/server/paddle.ts), and stating it here
 * would be the page asserting something it has not checked.
 *
 * Static and public: no session is required, because Paddle's redirect may
 * arrive before the customer's session cookie is presented.
 */
export default function WelcomePage() {
  return (
    <PageShell>
      <section className="relative mx-auto w-full max-w-[1600px] px-5 py-24 sm:px-8 md:py-32">
        <PageHeading
          eyebrow="CHECKOUT · COMPLETE"
          title="YOU'RE IN."
          subtitle="Your subscription is confirmed. Connect your Shopify store and REVSENTRY starts watching it."
        />

        <div className="mx-auto mt-14 max-w-xl">
          <GlassPanel accent className="p-7">
            <p className="display text-sm tracking-wider2 text-bone">NEXT STEPS</p>
            <ol className="mt-5 flex flex-col gap-4 text-sm text-bone-soft">
              <li className="flex gap-3">
                <span className="text-ember-bright">01</span>
                Open your dashboard.
              </li>
              <li className="flex gap-3">
                <span className="text-ember-bright">02</span>
                Connect your Shopify store — read-only, one click.
              </li>
              <li className="flex gap-3">
                <span className="text-ember-bright">03</span>
                REVSENTRY learns what a normal day looks like, then alerts you the
                moment it stops being normal.
              </li>
            </ol>

            <Link
              href="/app"
              className="mt-8 inline-flex items-center rounded-full border border-ember/40 bg-ember/15 px-5 py-2.5 text-[0.6875rem] uppercase tracking-wider2 text-ember-bright transition-colors hover:bg-ember/25"
            >
              Go to dashboard
            </Link>
          </GlassPanel>
        </div>
      </section>
    </PageShell>
  );
}
