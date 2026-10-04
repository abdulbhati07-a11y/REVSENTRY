import type { Metadata } from 'next';
import { LEGAL } from '@/lib/legal';
import { canonical } from '@/lib/seo';
import {
  LegalDoc,
  LegalSection,
  LegalSub,
  LegalList,
  LegalLink,
} from '@/components/legal/LegalDoc';

export const metadata: Metadata = {
  title: `Terms of Service — ${LEGAL.product}`,
  description: `The terms governing your use of ${LEGAL.product}, a Shopify revenue-monitoring service operated by ${LEGAL.operator}.`,
  ...canonical('/terms'),
};

const SECTIONS = [
  { id: 'agreement', title: '1. This agreement' },
  { id: 'service', title: '2. What REVSENTRY does' },
  { id: 'account', title: '3. Your account' },
  { id: 'shopify', title: '4. Connecting a Shopify store' },
  { id: 'plans', title: '5. Plans, prices and the free trial' },
  { id: 'paddle', title: '6. Paddle is the merchant of record' },
  { id: 'renewal', title: '7. Renewal and cancellation' },
  { id: 'failed-payments', title: '8. If a payment fails' },
  { id: 'use', title: '9. Acceptable use' },
  { id: 'availability', title: '10. Availability and changes' },
  { id: 'disclaimers', title: '11. Disclaimers' },
  { id: 'liability', title: '12. Limitation of liability' },
  { id: 'termination', title: '13. Ending this agreement' },
  { id: 'law', title: '14. Governing law and changes' },
] as const;

export default function TermsPage() {
  return (
    <LegalDoc
      eyebrow="LEGAL · TERMS OF SERVICE"
      title="TERMS OF SERVICE"
      summary={`These Terms govern your use of ${LEGAL.product}. Please read them before you create an account or start a subscription.`}
      sections={SECTIONS}
    >
      <LegalSection id="agreement" n="01" title="This agreement">
        <p>
          {LEGAL.product} is a software service operated by {LEGAL.operator}, {LEGAL.operatorDescriptor},
          whose principal place of business is at {LEGAL.operatorAddress} (“we”, “us”, “our”). In these
          Terms, “you” means the person or organisation using the service.
        </p>
        <p>
          By creating an account, connecting a store, or starting a subscription, you agree to these
          Terms. If you do not agree with them, do not use the service.
        </p>
        <p>
          If you are entering into this agreement for a company or another organisation, you confirm
          that you are authorised to bind that organisation to these Terms.
        </p>
        <p>
          This agreement includes our <LegalLink href="/privacy">Privacy Policy</LegalLink> and our{' '}
          <LegalLink href="/refunds">Refund Policy</LegalLink>.
        </p>
      </LegalSection>

      <LegalSection id="service" n="02" title="What REVSENTRY does">
        <p>
          {LEGAL.product} connects to a Shopify store you control, reads your order and refund data,
          calculates daily revenue, order and refund figures, and alerts you when one of those figures
          falls below a threshold. Depending on your plan it may also generate an automated
          explanation of a likely cause and deliver alerts by email, SMS or Slack.
        </p>
        <p>
          The service is a monitoring tool. It is not an accounting system, it is not a source of
          financial, tax or legal advice, and it is not a substitute for your own books and records.
          Every figure it shows is derived from data Shopify returns, so it is only ever as accurate as
          that data and the access you have granted us.
        </p>
      </LegalSection>

      <LegalSection id="account" n="03" title="Your account">
        <LegalList>
          <li>You must give us accurate information when you sign up, and keep it accurate.</li>
          <li>
            You are responsible for keeping your password confidential and for everything done through
            your account. Tell us promptly at {LEGAL.contactEmail} if you believe someone else has
            access.
          </li>
          <li>
            You must be at least 18 years old, or otherwise have the legal capacity to enter into this
            agreement.
          </li>
          <li>One account per person or organisation, unless we agree otherwise in writing.</li>
        </LegalList>
      </LegalSection>

      <LegalSection id="shopify" n="04" title="Connecting a Shopify store">
        <p>
          You may only connect a Shopify store that you own or are authorised to manage. By connecting
          a store you confirm you have that authority.
        </p>
        <LegalSub>What we are given</LegalSub>
        <p>
          We ask Shopify for read-only access to orders, products and reports. We do not request, and
          cannot obtain, permission to write to your store — we cannot change orders, prices, products
          or settings, and we do not sell or share your store data with anyone other than the service
          providers listed in our <LegalLink href="/privacy">Privacy Policy</LegalLink>.
        </p>
        <LegalSub>Ending the connection</LegalSub>
        <p>
          You can revoke our access at any time by uninstalling the app from your Shopify admin. When
          Shopify notifies us that the app has been uninstalled, we clear the stored access token
          immediately, which stops all further reads of your store. Your stored history is retained —
          see the retention section of the Privacy Policy.
        </p>
        <p>Your use of Shopify is governed by your own agreement with Shopify.</p>
      </LegalSection>

      <LegalSection id="plans" n="05" title="Plans, prices and the free trial">
        <p>
          The plans, what each includes, and the features available on each are described on our{' '}
          <LegalLink href="/pricing">pricing page</LegalLink>. Starter and Growth can be purchased
          directly; Scale is arranged by agreement and is not sold through self-serve checkout.
        </p>
        <p>
          Prices are shown to you at checkout, in the currency Paddle determines for your location, and
          any taxes are calculated and collected there. We do not set a price for you individually and
          we do not process the payment ourselves.
        </p>
        <LegalSub>The free trial</LegalSub>
        <p>
          Subscriptions begin with a {LEGAL.trialDays}-day free trial. A payment method is required to
          start the trial, but no charge is taken during it. If you do not cancel before the trial
          ends, the first payment is taken automatically and the subscription continues at the billing
          period you selected. We may change or withdraw trial offers at any time; we will not charge
          you before the date we told you about at checkout.
        </p>
      </LegalSection>

      <LegalSection id="paddle" n="06" title="Paddle is the merchant of record">
        <p>
          Our order process is conducted by our online reseller Paddle.com. Paddle.com is the Merchant
          of Record for all our orders, and provides all customer service enquiries and handles returns.
          In plain terms:
        </p>
        <LegalList>
          <li>
            Your contract for the purchase of a subscription is with Paddle, not with us. Paddle&rsquo;s
            own buyer terms apply to that transaction and are shown to you in the checkout.
          </li>
          <li>Paddle is the seller on your card or bank statement.</li>
          <li>
            Paddle is responsible for processing your payment, for calculating and remitting any sales
            tax, VAT or GST, and for issuing your invoices and receipts.
          </li>
          <li>
            Refunds are issued by Paddle. Our <LegalLink href="/refunds">Refund Policy</LegalLink>{' '}
            explains how they work.
          </li>
        </LegalList>
        <p>
          We never see or store your card details. We receive only an identifier for your Paddle
          customer record, your plan, and the status of your subscription.
        </p>
      </LegalSection>

      <LegalSection id="renewal" n="07" title="Renewal and cancellation">
        <p>
          Subscriptions renew automatically at the end of each billing period — monthly or yearly — at
          the price shown at checkout, until you cancel.
        </p>
        <p>
          You may cancel at any time, and cancelling stops all future renewals. You keep access to the
          service until the end of the period you have already paid for. We do not pro-rate or refund
          part of a billing period when you cancel partway through it; the{' '}
          <LegalLink href="/refunds">Refund Policy</LegalLink> explains the limited cases where a
          refund is available.
        </p>
        <LegalSub>How to cancel</LegalSub>
        <p>
          Use <strong className="text-bone">Manage billing</strong> in your account settings. That
          opens the customer portal run by Paddle, our merchant of record, where you can cancel,
          change your payment method and download your invoices. You can also email us at{' '}
          {LEGAL.contactEmail} from your account address and we will cancel the subscription in
          Paddle for you. We action cancellation requests promptly, and in any event before your
          next renewal date if you write to us at least three business days beforehand.
        </p>
      </LegalSection>

      <LegalSection id="failed-payments" n="08" title="If a payment fails">
        <p>
          If a renewal payment fails, Paddle will retry it and will contact you about the failed
          payment. While a subscription is past due or paused, access to the service is suspended, and
          it resumes automatically once a payment succeeds.
        </p>
        <p>
          We do not operate a grace period beyond Paddle&rsquo;s own retry process. If payment is not
          completed, the subscription may be cancelled.
        </p>
      </LegalSection>

      <LegalSection id="use" n="09" title="Acceptable use">
        <p>You agree not to:</p>
        <LegalList>
          <li>use the service for anything unlawful, or to monitor a store you are not authorised to access;</li>
          <li>attempt to access another customer&rsquo;s account or data;</li>
          <li>resell, sublicense or provide the service to third parties without our written agreement;</li>
          <li>
            interfere with the service, probe it for vulnerabilities without our written permission, or
            place a load on it that is disproportionate to your plan;
          </li>
          <li>
            copy or reverse engineer the service, except where the law expressly permits it;
          </li>
          <li>use alert delivery to send unsolicited messages to anyone.</li>
        </LegalList>
        <p>
          We may suspend an account that we reasonably believe is being used in breach of this section,
          and will tell you why.
        </p>
      </LegalSection>

      <LegalSection id="availability" n="10" title="Availability and changes">
        <p>
          We work to keep {LEGAL.product} available, but we do not promise uninterrupted service. The
          service depends on third parties — Shopify, Paddle, our hosting and database providers — and
          an outage or API change at any of them may interrupt it. Scheduled maintenance and security
          work may also cause downtime.
        </p>
        <p>
          Detection runs on a scheduled sweep rather than continuously, so alerts are not instant.
          Alerts depend on third-party delivery networks and are not guaranteed to arrive.
        </p>
        <p>
          We may add, change or remove features. If we make a change that materially reduces what your
          current plan provides, we will give you reasonable notice and you may cancel.
        </p>
      </LegalSection>

      <LegalSection id="disclaimers" n="11" title="Disclaimers">
        <p>
          To the fullest extent permitted by law, the service is provided “as is” and “as available”,
          without warranties of any kind, express or implied.
        </p>
        <LegalList>
          <li>
            <strong className="text-bone">Detection is heuristic.</strong> It can miss a real drop in
            revenue and it can raise a false alarm. It is a monitoring aid, not a guarantee, and it
            should not be your only means of watching your business.
          </li>
          <li>
            <strong className="text-bone">Automated cause analysis is a suggestion.</strong> Where your
            plan includes it, the explanation of a likely cause is generated automatically, may be
            incomplete or wrong, and is not professional advice.
          </li>
          <li>
            <strong className="text-bone">Figures are derived.</strong> All numbers come from data
            Shopify returns to us and may differ from your own records or Shopify&rsquo;s own reports.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection id="liability" n="12" title="Limitation of liability">
        <p>
          To the fullest extent permitted by law, we exclude liability for indirect, incidental,
          special and consequential losses, and for lost profits, lost revenue, lost business
          opportunity and lost or corrupted data.
        </p>
        <p>
          Our total aggregate liability arising out of or relating to this agreement is limited to the
          greater of (a) the total amount you paid for the service in the twelve months before the
          event giving rise to the claim, or (b) USD 50.
        </p>
        <p>
          Nothing in these Terms limits any liability that cannot lawfully be limited, including
          liability for fraud, and nothing in these Terms affects statutory rights you have as a
          consumer.
        </p>
      </LegalSection>

      <LegalSection id="termination" n="13" title="Ending this agreement">
        <p>
          You may stop using the service at any time, and may cancel your subscription as described in
          section 7.
        </p>
        <p>
          We may suspend or end your access if you materially breach these Terms, if your payment is
          not completed, or if we are required to do so by law. Where it is practical to do so, we will
          tell you first and give you an opportunity to put things right.
        </p>
        <p>
          When this agreement ends, your right to use the service ends. What happens to your data is
          set out in the <LegalLink href="/privacy">Privacy Policy</LegalLink>.
        </p>
      </LegalSection>

      <LegalSection id="law" n="14" title="Governing law and changes">
        <p>
          These Terms are governed by the laws of {LEGAL.jurisdiction}, and disputes arising from them
          are subject to the courts of {LEGAL.jurisdiction}. If you are a consumer resident elsewhere,
          this does not deprive you of the protection of the mandatory consumer law of your country of
          residence.
        </p>
        <p>
          We may update these Terms from time to time. If a change is material we will tell you by
          email or in the app before it takes effect. Continuing to use the service after that means
          you accept the updated Terms. If you do not accept them, you may cancel.
        </p>
        <p>
          Questions about these Terms go to{' '}
          <LegalLink href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</LegalLink>.
        </p>
      </LegalSection>
    </LegalDoc>
  );
}
