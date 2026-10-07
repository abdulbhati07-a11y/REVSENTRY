import Link from 'next/link';
import { Mail } from 'lucide-react';
import { PageShell, PageHeading } from '@/components/ui/PageShell';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { TechnicalLabel } from '@/components/ui/TechnicalLabel';
import { Reveal, RevealGroup } from '@/components/motion/Reveal';
import { Magnetic } from '@/components/motion/Magnetic';
import { LEGAL } from '@/lib/legal';
import { canonical } from '@/lib/seo';

export const metadata = {
  title: `Support — ${LEGAL.product}`,
  description: `Fixes for the things that most often go wrong with ${LEGAL.product}: a store that will not connect, alerts that do not arrive, billing and cancellation, and what to do when a drop is missed.`,
  ...canonical('/support'),
};

const MAILTO = `mailto:${LEGAL.contactEmail}`;

/**
 * Every answer here is drawn from something the site already publishes — the
 * Terms of Service, the plan features, and the privacy policy. Nothing states a
 * number, an interval or a guarantee that is not written down somewhere a
 * customer can check, because a help page that quietly invents an SLA is worse
 * than no help page at all.
 */
const SECTIONS = [
  {
    n: '01',
    title: 'MY SHOPIFY STORE WILL NOT CONNECT',
    body: [
      'The connection is Shopify’s own OAuth screen, and it asks for read-only access to orders, products and reports. We never request — and cannot obtain — permission to write to your store: we cannot change orders, prices, products or settings.',
      'If the install screen does not complete, the usual cause is being signed in to a different Shopify account, or to a store where your user cannot install apps. Sign in to the right admin and try again. A failed attempt grants us nothing.',
      'Still stuck? Email us with your store domain and what you saw on screen.',
    ],
    points: [],
  },
  {
    n: '02',
    title: 'MY ALERTS ARE NOT ARRIVING',
    body: [
      'Three things have to line up before a message reaches you, and it is usually the second or third.',
    ],
    points: [
      'Detection runs on a scheduled sweep rather than continuously, so alerts are not instant. A drop is caught on the next pass, not the next second.',
      'Alerts are delivered on the channels your plan includes. Starter alerts by email; Growth and above add Slack and SMS. A channel that is not set up will stay silent.',
      'Delivery depends on third-party networks and is not guaranteed to arrive. For email alerts, check your spam folder before anything else.',
      'A metric also has to move past your threshold in the harmful direction. A loose threshold will let a small drop pass without tripping.',
    ],
  },
  {
    n: '03',
    title: 'A DROP WAS MISSED, OR AN ALERT WAS A FALSE ALARM',
    body: [
      'Both are possible, and the Terms say so plainly: detection is heuristic. It can miss a real drop, and it can raise an alarm when nothing was wrong. It is a monitoring aid, not a guarantee, and it should not be your only means of watching your business.',
      'Thresholds are tunable per store, so a store with spiky traffic can be set looser than one with steady volume. If your alerts are consistently too noisy or too quiet, that is the control to reach for.',
      'Either way, tell us the date and the metric. Missed drops are the ones we most want to hear about.',
    ],
  },
  {
    n: '04',
    title: 'BILLING, INVOICES AND REFUNDS',
    body: [
      'Paddle is our merchant of record, which means your contract for the purchase is with Paddle rather than with us. Paddle is the seller on your card or bank statement, calculates and remits any sales tax, issues your invoices and receipts, and processes any refund. Paddle’s own buyer terms apply to the transaction.',
      'Manage billing in your account settings opens Paddle’s customer portal, where you can change your payment method and download your invoices.',
      'What we can do: we can see your plan and the status of your subscription, and we can cancel it for you. What we cannot do: we never see or store your card details, and we cannot take a payment or issue a refund ourselves.',
    ],
  },
  {
    n: '05',
    title: 'CANCELLING MY SUBSCRIPTION',
    body: [
      'You can cancel at any time, and cancelling stops every future renewal. You keep access to the service until the end of the period you have already paid for. We do not pro-rate or refund part of a billing period when you cancel partway through it.',
      'Cancel from Manage billing in your account settings, or email us from your account address and we will cancel the subscription in Paddle for you. We action cancellation requests promptly, and in any event before your next renewal date if you write to us at least three business days beforehand.',
    ],
  },
  {
    n: '06',
    title: 'MY PAYMENT FAILED',
    body: [
      'Paddle retries the payment and contacts you about it. While a subscription is past due or paused, access to the service is suspended, and it resumes automatically once a payment succeeds.',
      'There is no grace period beyond Paddle’s own retry process. If the payment is never completed, the subscription may be cancelled.',
    ],
  },
  {
    n: '07',
    title: 'I CANNOT GET INTO MY ACCOUNT',
    body: [
      'Email us from the address on the account. If you cannot get into that mailbox either, include your store domain so we can identify you from the connection instead.',
      'If you believe someone else has access to your account, tell us promptly — that is the one case where it is worth writing even if you are not sure.',
    ],
  },
  {
    n: '08',
    title: 'HOW DOES THE FREE TRIAL WORK?',
    body: [
      `Subscriptions begin with a ${LEGAL.trialDays}-day free trial. A payment method is required to start it, but no charge is taken during the trial itself.`,
      'If you do not cancel before the trial ends, the first payment is taken automatically and the subscription continues at the billing period you selected at checkout. Cancel any time before then and you are not charged.',
    ],
  },
];

export default function SupportPage() {
  return (
    <PageShell>
      <section className="relative mx-auto w-full max-w-[1600px] px-5 py-24 sm:px-8 md:py-32">
        <PageHeading
          eyebrow="SUPPORT · SELF-SERVE FIRST"
          title="GET UNSTUCK."
          subtitle="The eight things that most often go wrong, and what actually happens in each case. If your answer is not here, one email is all it takes."
        />
      </section>

      <section className="relative mx-auto w-full max-w-4xl px-5 pb-24 sm:px-8 md:pb-32">
        <RevealGroup variant="rise" perChild stagger={0.07} className="flex flex-col gap-4">
          {SECTIONS.map((s) => (
            <GlassPanel
              key={s.n}
              data-reveal-child
              accent
              className="flex flex-col gap-4 p-6 sm:p-7"
            >
              <div className="flex items-baseline gap-4">
                <span className="display shrink-0 text-xl text-ember-bright">{s.n}</span>
                <h2 className="display text-base tracking-wider2 text-bone sm:text-lg">
                  {s.title}
                </h2>
              </div>

              <div className="flex flex-col gap-3">
                {s.body.map((p) => (
                  <p key={p} className="text-base leading-relaxed text-bone-soft">
                    {p}
                  </p>
                ))}
              </div>

              {s.points && s.points.length > 0 && (
                <ul className="flex flex-col gap-3">
                  {s.points.map((p) => (
                    <li key={p} className="flex gap-3 text-base leading-relaxed text-bone-soft">
                      <span className="mt-2.5 h-1 w-1 shrink-0 rounded-full bg-ember" aria-hidden />
                      {p}
                    </li>
                  ))}
                </ul>
              )}
            </GlassPanel>
          ))}
        </RevealGroup>

        {/* The honest end of the page: no contact form, because this address
            receives but cannot send and there is no sending service behind it.
            A form here would promise a reply the site cannot deliver. */}
        <Reveal variant="rise" delay={0.1}>
          <div className="mt-16 flex flex-col items-center gap-4 text-center">
            <TechnicalLabel dot className="justify-center text-ember-bright">
              STILL STUCK?
            </TechnicalLabel>
            <p className="max-w-lg text-base leading-relaxed text-bone-soft">
              There is no contact form on this site, and no live chat. Email reaches the person who
              builds {LEGAL.product}, and a message with your store domain and what you saw in it is
              usually enough to solve the problem in one exchange.
            </p>
            <Magnetic strength={0.2}>
              <a
                href={MAILTO}
                className="display inline-flex h-12 items-center justify-center gap-2 rounded-full bg-ember px-8 text-[0.78rem] tracking-wider2 text-ember-fg transition-transform duration-300 hover:scale-[1.01]"
                data-cursor="expand"
              >
                <Mail size={16} />
                EMAIL {LEGAL.contactEmail}
              </a>
            </Magnetic>
            <p className="text-sm text-bone-mute">
              Or see the other ways to reach us on the{' '}
              <Link
                href="/contact"
                className="text-bone-soft underline decoration-bone/25 underline-offset-4 transition-colors hover:text-bone"
                data-cursor="expand"
              >
                contact page
              </Link>
              .
            </p>
          </div>
        </Reveal>
      </section>
    </PageShell>
  );
}
