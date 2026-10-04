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
  title: `Refund Policy — ${LEGAL.product}`,
  description: `How refunds and cancellations work for ${LEGAL.product}, and how to request one from Paddle as merchant of record.`,
  ...canonical('/refunds'),
};

const SECTIONS = [
  { id: 'who', title: '1. Who issues refunds' },
  { id: 'trial', title: '2. The free trial' },
  { id: 'policy', title: '3. Our refund policy' },
  { id: 'statutory', title: '4. Your statutory rights' },
  { id: 'how', title: '5. How to request a refund' },
  { id: 'cancellation', title: '6. Cancelling is not refunding' },
  { id: 'renewals', title: '7. Renewals' },
  { id: 'chargebacks', title: '8. Chargebacks' },
  { id: 'contact', title: '9. Contact' },
] as const;

export default function RefundsPage() {
  return (
    <LegalDoc
      eyebrow="LEGAL · REFUND POLICY"
      title="REFUND POLICY"
      summary={`How refunds and cancellations work for ${LEGAL.product}, what the free trial does and does not commit you to, and how to get your money back if you are owed it.`}
      sections={SECTIONS}
    >
      <LegalSection id="who" n="01" title="Who issues refunds">
        <p>
          Paddle is the merchant of record for every {LEGAL.product} subscription. That means your
          purchase contract is with Paddle, Paddle appears on your card or bank statement, and Paddle
          — not us — issues refunds and handles the payment side of customer service.
        </p>
        <p>
          We work with Paddle on refund requests and can confirm your subscription status and usage,
          but the money moves from Paddle back to you.
        </p>
      </LegalSection>

      <LegalSection id="trial" n="02" title="The free trial">
        <p>
          Every subscription starts with a {LEGAL.trialDays}-day free trial. You are not charged during
          it. If you cancel before the trial ends, you are never charged at all.
        </p>
        <p>
          If you do not cancel, the first payment is taken automatically on the day the trial ends and
          the subscription continues at the billing period you chose. The date of that first charge is
          shown to you at checkout — please note it, because it is the date that matters.
        </p>
        <p>
          If a charge reaches you that you did not intend, tell us promptly. Where the charge is close
          to the trial end and the service has barely been used, we will support a refund with Paddle.
        </p>
      </LegalSection>

      <LegalSection id="policy" n="03" title="Our refund policy">
        <p>
          Our refund policy is Paddle&rsquo;s standard refund policy. We do not operate a separate or
          stricter scheme of our own. You can read it here:{' '}
          <LegalLink href={LEGAL.paddleRefundPolicyUrl} external>
            Paddle&rsquo;s Refund Policy
          </LegalLink>
          .
        </p>
        <p>
          It sets out the circumstances in which a refund is available — broadly, where the product is
          faulty, not as described, or was not delivered — and the window in which you can ask for one.
          Where their policy and this page appear to differ, theirs governs, because theirs is the
          policy you agreed to at checkout.
        </p>
      </LegalSection>

      <LegalSection id="statutory" n="04" title="Your statutory rights">
        <p>
          Nothing in this policy reduces a right you have by law. Where the law gives you a stronger
          right than this policy does, the law wins.
        </p>
        <p>
          If you are a consumer in the UK or the EU, you may have a statutory right to withdraw from an
          online purchase within 14 days of making it. Because {LEGAL.product} is supplied digitally
          and begins immediately, that right can end once supply has started where you asked for
          immediate access and acknowledged that you would lose the withdrawal right — which is what
          the checkout asks you to confirm.
        </p>
        <p>
          Consumer law in your country may also give you remedies for a service that is faulty, not as
          described, or not provided at all. Those are unaffected by anything here.
        </p>
      </LegalSection>

      <LegalSection id="how" n="05" title="How to request a refund">
        <p>Either route works:</p>
        <LegalList>
          <li>
            <strong className="text-bone">Email us</strong> at{' '}
            <LegalLink href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</LegalLink> from your
            account address, with your Paddle order or invoice reference if you have it. Tell us what
            went wrong — it helps us fix it, and it helps the request.
          </li>
          <li>
            <strong className="text-bone">Contact Paddle directly</strong> as the merchant of record,
            using the support link in your Paddle receipt or on Paddle&rsquo;s website.
          </li>
        </LegalList>
        <p>
          Approved refunds are returned to the original payment method by Paddle. Paddle controls the
          timing, and banks vary in how quickly they show the credit; typically it takes a few business
          days after Paddle processes it.
        </p>
      </LegalSection>

      <LegalSection id="cancellation" n="06" title="Cancelling is not refunding">
        <p>
          This is the part most people need, so it is worth being precise.
        </p>
        <LegalList>
          <li>
            <strong className="text-bone">Cancelling</strong> stops all future charges. It does not
            refund the period you are currently in.
          </li>
          <li>
            <strong className="text-bone">After cancelling</strong>, you keep full access to the
            service until the end of the period you have already paid for, and then it ends. You will
            not be charged again.
          </li>
          <li>
            <strong className="text-bone">We do not pro-rate.</strong> Cancelling partway through a
            month or a year does not generate a partial refund.
          </li>
        </LegalList>
        <p>
          So if you want to be sure you are not charged again, cancel before the renewal date — not
          after. Cancelling is free and you do not need to give a reason.
        </p>
        <LegalSub>How to cancel</LegalSub>
        <p>
          Use <strong className="text-bone">Manage billing</strong> in your account settings, which
          opens the customer portal run by Paddle, or email {LEGAL.contactEmail} from your account
          address and we will cancel the subscription in Paddle for you. If you write to us, do it at
          least three business days before your renewal date so there is time to action it. Your
          Paddle receipt also carries cancellation options.
        </p>
      </LegalSection>

      <LegalSection id="renewals" n="07" title="Renewals">
        <p>
          Subscriptions renew automatically until cancelled. We do not currently send renewal reminder
          emails of our own, but Paddle emails a receipt for every successful payment, which is your
          record of what was charged and when.
        </p>
        <p>
          It is worth putting the renewal date in your calendar when you subscribe. That is a small
          ask, but it is the thing that prevents an unwanted renewal, and we would rather say so
          plainly than rely on you forgetting.
        </p>
      </LegalSection>

      <LegalSection id="chargebacks" n="08" title="Chargebacks">
        <p>
          If you believe a charge is wrong, please contact us or Paddle before asking your bank to
          reverse it. A chargeback takes considerably longer to resolve than a refund, and it usually
          ends with the same outcome.
        </p>
      </LegalSection>

      <LegalSection id="contact" n="09" title="Contact">
        <p>
          Refund questions go to{' '}
          <LegalLink href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</LegalLink>. Payment
          and invoice questions can also go directly to Paddle as the merchant of record.
        </p>
        <p>
          Read this together with our <LegalLink href="/terms">Terms of Service</LegalLink> and{' '}
          <LegalLink href="/privacy">Privacy Policy</LegalLink>.
        </p>
      </LegalSection>
    </LegalDoc>
  );
}
