'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Check } from 'lucide-react';
import { PageShell, PageHeading } from '@/components/ui/PageShell';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { MagneticButton } from '@/components/ui/MagneticButton';
import { TechnicalLabel } from '@/components/ui/TechnicalLabel';
import { Reveal, RevealGroup } from '@/components/motion/Reveal';
import { Parallax } from '@/components/motion/Parallax';
import { cn } from '@/lib/utils';
import { PADDLE_JS_SRC, type BillingCycle, type Tier } from '@/lib/paddle';

/**
 * PRICING — the sellable tiers, priced by Paddle.
 *
 * The layout, motion and glass treatment are unchanged from the Stripe-era page.
 * What moved is where the numbers and the checkout come from: prices are Paddle's
 * own localized totals rather than a hardcoded `$29`, and Subscribe opens Paddle
 * Checkout as an overlay on this page instead of navigating to a hosted one.
 *
 * Two rules the price display obeys, both deliberate:
 *   • Only `formattedTotals.total` is rendered. Paddle already formats it for the
 *     visitor's currency and locale, so reformatting or re-rounding it would undo
 *     work Paddle did correctly — and doing arithmetic on the frontend is how
 *     pages end up quoting a price the customer is not charged.
 *   • Until Paddle answers, the figure is an em dash, not the USD list price.
 *     Showing `$29` to a visitor who will be charged in euro is worse than
 *     showing nothing, and inventing a number to fill the gap is exactly the
 *     placeholder-data problem this page should not have.
 *
 * SCALE carries no priceId by design (see lib/paddle.ts), so its button keeps the
 * demo path rather than opening a checkout that cannot exist.
 */

/* ----------------------------- Paddle.js types ---------------------------- */
/* Minimal local declarations: Paddle.js is a CDN script, so there are no types
 * to import and inventing an npm dependency for them would undo the point. */

interface PaddleLineItem {
  price: { id: string };
  formattedTotals: { total: string };
}

interface PaddlePricePreview {
  data: { details: { lineItems: PaddleLineItem[] } };
}

interface PaddleApi {
  /* `environment` is NOT an Initialize option in the CDN build — the npm
   * wrapper takes it there, which is a different API surface. Here it is a
   * separate call, and its vocabulary is Paddle's: `sandbox` | `production`. */
  Environment: { set(environment: 'sandbox' | 'production'): void };
  Initialize(options: { token: string }): void;
  PricePreview(request: {
    items: { priceId: string; quantity: number }[];
    address?: { countryCode: string };
  }): Promise<PaddlePricePreview>;
  Checkout: {
    open(options: {
      items: { priceId: string; quantity: number }[];
      customer?: { email: string };
      customData?: Record<string, string>;
      settings?: { displayMode?: string; variant?: string; successUrl?: string };
    }): void;
  };
}

declare global {
  interface Window {
    Paddle?: PaddleApi;
  }
}

/** One script tag per document, shared across mounts and re-renders. */
let scriptPromise: Promise<void> | null = null;

function loadPaddleScript(): Promise<void> {
  if (window.Paddle) return Promise.resolve();
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = PADDLE_JS_SRC;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      // Cleared so a later mount can retry rather than inheriting a dead promise.
      scriptPromise = null;
      reject(new Error('Paddle.js could not be loaded'));
    };
    document.head.appendChild(script);
  });

  return scriptPromise;
}

/* --------------------------------- component ------------------------------- */

interface Props {
  tiers: Tier[];
  clientToken: string;
  environment: 'sandbox' | 'live';
  country: string | null;
}

export default function PricingTiers({ tiers, clientToken, environment, country }: Props) {
  const router = useRouter();
  const [cycle, setCycle] = useState<BillingCycle>('month');
  const [totals, setTotals] = useState<Record<string, string>>({});
  const [previewFailed, setPreviewFailed] = useState(false);
  const [email, setEmail] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  const priced = useMemo(() => tiers.filter((t) => t.priceId), [tiers]);

  // Paddle client-side identity, if the visitor is signed in. Best-effort: an
  // anonymous visitor is the normal case on a marketing page, and a failure here
  // must not affect pricing or checkout.
  //
  // The id matters as much as the email. It rides along as checkout custom data
  // and comes back on every subscription webhook, which is how the server knows
  // which account a Paddle customer belongs to. Without it the webhook has to
  // match on customer id alone, which only works after the first payment.
  useEffect(() => {
    let cancelled = false;
    fetch('/api/auth/me', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        const account = data?.user;
        if (typeof account?.email === 'string' && account.email.includes('@')) {
          setEmail(account.email);
        }
        if (typeof account?.id === 'string' && account.id) setUserId(account.id);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Initialize once the script is present. The environment is set explicitly
  // rather than left to Paddle's default, so a sandbox token can never be used
  // against live.
  //
  // It is a separate call, and it must come first: Paddle.js defaults to
  // `production`, so a sandbox token that is only passed to Initialize() points
  // at the live API. Two things about it are easy to get wrong — it is not an
  // option to Initialize() (that shape belongs to the npm wrapper, not this CDN
  // build), and Paddle's word for live is `production`, not our `live`.
  useEffect(() => {
    if (!clientToken) return;
    let cancelled = false;

    loadPaddleScript()
      .then(() => {
        if (cancelled || !window.Paddle) return;
        window.Paddle.Environment.set(environment === 'live' ? 'production' : 'sandbox');
        window.Paddle.Initialize({ token: clientToken });
        setReady(true);
      })
      .catch(() => {
        // Script blocked or offline — the buttons fall back to /signup, which is
        // what this page did before billing existed. Never a dead button.
        if (!cancelled) setReady(false);
      });

    return () => {
      cancelled = true;
    };
  }, [clientToken, environment]);

  // Re-price whenever the cycle changes. Country is fixed for the life of the
  // request, so it is not a dependency of anything that can change here.
  useEffect(() => {
    if (!ready || !window.Paddle || priced.length === 0) return;
    let cancelled = false;

    window.Paddle.PricePreview({
      items: priced.map((tier) => ({ priceId: tier.priceId![cycle], quantity: 1 })),
      // No country means no address at all: Paddle geolocates the visitor from
      // their IP. An empty or invented country code would override that with a
      // worse answer.
      ...(country ? { address: { countryCode: country } } : {}),
    })
      .then((result) => {
        if (cancelled) return;
        const next: Record<string, string> = {};
        for (const item of result.data.details.lineItems) {
          next[item.price.id] = item.formattedTotals.total;
        }
        setTotals(next);
        setPreviewFailed(false);
      })
      .catch(() => {
        if (!cancelled) setPreviewFailed(true);
      });

    return () => {
      cancelled = true;
    };
  }, [ready, cycle, country, priced]);

  /**
   * Open Paddle Checkout — for a signed-in visitor only.
   *
   * The `userId` sent as checkout custom data is the only thing that lets the
   * webhook match a payment back to an account (see `resolveUser` in
   * lib/server/paddle.ts). Without it there is nothing to match on: the customer
   * id has not been stored against any account yet, and the webhook has no email
   * fallback. A signed-out purchase is therefore charged and then silently
   * dropped — the customer pays and is granted nothing, with no way to recover
   * it afterwards. A session is a precondition for checkout, not an extra.
   *
   * The identity is re-read here rather than trusted from state, because the
   * mount probe may not have answered yet. Sending a signed-in visitor to
   * /signup purely because of that race would be its own bug.
   */
  const subscribe = useCallback(
    async (tier: Tier) => {
      if (!tier.priceId) {
        router.push('/signup');
        return;
      }

      let accountId = userId;
      let accountEmail = email;
      if (!accountId) {
        try {
          const res = await fetch('/api/auth/me', { credentials: 'include' });
          const account = (await res.json())?.user;
          if (typeof account?.id === 'string' && account.id) {
            accountId = account.id;
            if (typeof account.email === 'string') accountEmail = account.email;
            setUserId(accountId);
            if (accountEmail) setEmail(accountEmail);
          }
        } catch {
          // Offline or a failed probe — handled exactly like a signed-out
          // visitor below, which is the safe direction to fail in.
        }
      }

      if (!accountId || !window.Paddle) {
        router.push('/signup');
        return;
      }

      window.Paddle.Checkout.open({
        items: [{ priceId: tier.priceId[cycle], quantity: 1 }],
        ...(accountEmail ? { customer: { email: accountEmail } } : {}),
        // Links the Paddle customer to our account before any payment exists.
        // Paddle copies custom data onto the created subscription and echoes it
        // on every later event, so the webhook can resolve the account exactly
        // rather than guessing from the customer id.
        customData: { userId: accountId },
        settings: {
          displayMode: 'overlay',
          variant: 'one-page',
          successUrl: `${window.location.origin}/welcome`,
        },
      });
    },
    [cycle, email, userId, router],
  );

  const priceFor = (tier: Tier): string | null => {
    if (!tier.priceId) return null;
    return totals[tier.priceId[cycle]] ?? null;
  };

  return (
    <PageShell>
      <section className="relative mx-auto w-full max-w-[1600px] px-5 py-24 sm:px-8 md:py-32">
        {/* Ember bloom seated behind the tiers, drifting against the scroll. */}
        <Parallax
          y={-90}
          ariaHidden
          className="pointer-events-none absolute inset-x-0 top-[38%] mx-auto h-[26rem] max-w-3xl"
        >
          <div
            className="h-full w-full"
            style={{
              background:
                'radial-gradient(50% 50% at 50% 50%, rgb(var(--ember-rgb) / 0.10), transparent 70%)',
            }}
          />
        </Parallax>

        <PageHeading
          eyebrow="PRICING · SIMPLE & HONEST"
          title="PRICED TO PAY FOR ITSELF."
          subtitle="One caught revenue drop covers the plan. Start with a 7-day free trial — connect your store in a click, cancel anytime."
        />

        {/* Billing cycle. Additive to the original layout; the tiers below are
            untouched. */}
        <Reveal variant="fade" start="top 95%">
          <div className="mt-12 flex justify-center">
            <div
              role="group"
              aria-label="Billing cycle"
              className="inline-flex items-center gap-1 rounded-full border border-bone/10 bg-bone/[0.03] p-1"
            >
              {(['month', 'year'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setCycle(option)}
                  aria-pressed={cycle === option}
                  className={cn(
                    'rounded-full px-4 py-2 text-[0.6875rem] tracking-wider2 uppercase transition-colors',
                    cycle === option
                      ? 'bg-ember/15 text-ember-bright'
                      : 'text-bone-mute hover:text-bone-soft',
                  )}
                >
                  {option === 'month' ? 'Monthly' : 'Yearly'}
                </button>
              ))}
            </div>
          </div>
        </Reveal>

        <RevealGroup
          variant="depth"
          childSelector="[data-reveal-card]"
          stagger={0.12}
          className="relative mt-10 grid grid-cols-1 gap-5 lg:grid-cols-3"
        >
          {tiers.map((tier) => (
            <div key={tier.name} data-reveal-card className="flex">
              <GlassPanel
                accent
                hover
                sheen
                glow={tier.highlight}
                className={cn(
                  'flex w-full flex-col p-7',
                  // The popular tier stands taller than its neighbours. Height,
                  // not a transform, so it never fights the hover lift.
                  tier.highlight && 'ring-1 ring-ember/40 lg:-my-3 lg:py-10',
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="display text-lg tracking-wider2 text-bone">{tier.name}</span>
                  {tier.highlight && (
                    <TechnicalLabel className="rounded-full border border-ember/40 px-2.5 py-1 text-ember-bright">
                      MOST POPULAR
                    </TechnicalLabel>
                  )}
                </div>

                <p className="mt-2 text-sm text-bone-soft">{tier.description}</p>

                <div className="mt-6 flex items-end gap-1.5">
                  {/* Paddle's own string, rendered as-is. */}
                  <span className="display text-5xl text-bone">{priceFor(tier) ?? '—'}</span>
                  {tier.priceId && (
                    <span className="mb-1.5 text-sm text-bone-mute">
                      {cycle === 'month' ? '/ mo' : '/ yr'}
                    </span>
                  )}
                </div>

                <RevealGroup
                  as="ul"
                  variant="slide-right"
                  stagger={0.055}
                  start="top 80%"
                  className="mt-7 flex flex-1 flex-col gap-3"
                >
                  {tier.features.map((f) => (
                    <li
                      key={f}
                      data-reveal-child
                      className="flex items-start gap-3 text-sm text-bone-soft"
                    >
                      <Check size={15} className="mt-0.5 shrink-0 text-ember-bright" />
                      {f}
                    </li>
                  ))}
                </RevealGroup>

                <div className="mt-8">
                  <MagneticButton
                    onClick={() => {
                      void (tier.priceId ? subscribe(tier) : router.push('/signup'));
                    }}
                    variant={tier.highlight ? 'solid' : 'ghost'}
                    strength={0.3}
                    className="w-full"
                  >
                    {tier.cta}
                  </MagneticButton>
                </div>
              </GlassPanel>
            </div>
          ))}
        </RevealGroup>

        <Reveal variant="fade" start="top 95%">
          <p className="mt-12 text-center text-sm text-bone-mute">
            All plans include a 7-day free trial. Cancel anytime.
            {/* Claimed only when we actually told Paddle a country. With no
                country we pass no address and Paddle geolocates the visitor,
                so the resulting currency is Paddle's answer, not necessarily
                their local one — asserting "your local currency" there would
                be a statement we cannot back up. */}
            {country && ' Prices shown in your local currency.'}
            {previewFailed && ' Live pricing is unavailable right now — reload to try again.'}
          </p>

          {/* Appended, not folded into the line above: the merchant-of-record
              disclosure and the two policy links are what a card network and
              Paddle both expect to find next to a price, and the sentence above
              is customer-facing copy that already reads correctly as it is. */}
          <p className="mt-3 text-center text-xs text-bone-mute">
            Payments are processed by Paddle, our merchant of record. See our{' '}
            <Link
              href="/refunds"
              className="underline decoration-bone/20 underline-offset-4 transition-colors hover:text-ember-bright"
            >
              Refund Policy
            </Link>{' '}
            and{' '}
            <Link
              href="/terms"
              className="underline decoration-bone/20 underline-offset-4 transition-colors hover:text-ember-bright"
            >
              Terms of Service
            </Link>
            .
          </p>
        </Reveal>
      </section>
    </PageShell>
  );
}
