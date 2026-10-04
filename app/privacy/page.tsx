import type { Metadata } from 'next';
import { LEGAL } from '@/lib/legal';
import { canonical } from '@/lib/seo';
import {
  LegalDoc,
  LegalSection,
  LegalSub,
  LegalList,
  LegalLink,
  tableClass,
  thClass,
  tdClass,
} from '@/components/legal/LegalDoc';

export const metadata: Metadata = {
  title: `Privacy Policy — ${LEGAL.product}`,
  description: `What ${LEGAL.product} collects, what it deliberately does not collect, and how long each thing is kept.`,
  ...canonical('/privacy'),
};

const SECTIONS = [
  { id: 'who', title: '1. Who is responsible' },
  { id: 'collect', title: '2. What we collect' },
  { id: 'not-collect', title: '3. What we do not collect' },
  { id: 'cookies', title: '4. Cookies' },
  { id: 'ip', title: '5. IP addresses and rate limiting' },
  { id: 'why', title: '6. Why we use it' },
  { id: 'sharing', title: '7. Who else sees it' },
  { id: 'transfers', title: '8. Where your data is processed' },
  { id: 'retention', title: '9. How long we keep it' },
  { id: 'rights', title: '10. Your rights' },
  { id: 'security', title: '11. How we protect it' },
  { id: 'children', title: '12. Children' },
  { id: 'changes', title: '13. Changes to this policy' },
  { id: 'contact', title: '14. Contact' },
] as const;

export default function PrivacyPage() {
  return (
    <LegalDoc
      eyebrow="LEGAL · PRIVACY POLICY"
      title="PRIVACY POLICY"
      summary={`This policy explains what ${LEGAL.product} collects, why, who else sees it, and how long we keep it. It is written to be checkable against the product rather than to be read once and forgotten.`}
      sections={SECTIONS}
    >
      <LegalSection id="who" n="01" title="Who is responsible">
        <p>
          {LEGAL.product} is operated by {LEGAL.operator}, {LEGAL.operatorDescriptor}, at{' '}
          {LEGAL.operatorAddress}. For the purposes of data protection law, that is who is responsible
          for the personal data described here.
        </p>
        <p>
          Payments are the exception. Paddle is the merchant of record for every subscription, so
          Paddle is responsible for the payment and billing data you give it. See section 7.
        </p>
      </LegalSection>

      <LegalSection id="collect" n="02" title="What we collect">
        <LegalSub>Account</LegalSub>
        <LegalList>
          <li>Your email address — this is your account identifier and where we write to you.</li>
          <li>
            Your password, stored only as a scrypt hash with a per-user salt. We never store the
            password itself and cannot recover it.
          </li>
          <li>
            Your plan, the status of your subscription or trial, and the identifier Paddle uses for
            your customer record.
          </li>
          <li>Your alert preferences, and any separate alert email address or phone number you give us.</li>
        </LegalList>

        <LegalSub>The store you connect</LegalSub>
        <LegalList>
          <li>Your Shopify store domain and the date you connected it.</li>
          <li>
            The Shopify access token issued to us when you install the app. It is stored on our servers
            and used only to read your store&rsquo;s data.
          </li>
          <li>Your alert threshold for that store.</li>
        </LegalList>

        <LegalSub>Your store&rsquo;s figures</LegalSub>
        <LegalList>
          <li>
            One aggregated record per day per store: revenue, order count, refund figures and the
            conversion rate for that day.
          </li>
          <li>The alerts those figures triggered, and the automated cause summary where your plan includes one.</li>
        </LegalList>
        <p>
          We read order and refund records from Shopify in order to calculate those daily totals. What
          we keep is the totals — not a copy of your order book.
        </p>
      </LegalSection>

      <LegalSection id="not-collect" n="03" title="What we do not collect">
        <p>Several things are absent by design, not by accident:</p>
        <LegalList>
          <li>
            <strong className="text-bone">No analytics or advertising trackers.</strong> There is no
            Google Analytics, no Meta pixel, no session recording and no third-party tracking script on
            this site. The only third-party script we load is Paddle&rsquo;s, and only on the pricing
            page, to show prices and open checkout.
          </li>
          <li>
            <strong className="text-bone">No card details.</strong> Card data goes directly to Paddle
            in its checkout. It never reaches our servers and we could not store it if we wanted to.
          </li>
          <li>
            <strong className="text-bone">No shopping history.</strong> We do not build profiles of
            your customers, and we do not store their names, addresses, emails or payment details.
          </li>
          <li>
            <strong className="text-bone">No user-agent or device fingerprinting.</strong> We do not
            record your browser string, screen size or any other fingerprinting signal.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection id="cookies" n="04" title="Cookies">
        <p>We set exactly one cookie:</p>
        <table className={tableClass}>
          <thead>
            <tr>
              <th className={thClass}>NAME</th>
              <th className={thClass}>PURPOSE</th>
              <th className={thClass}>LIFETIME</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className={tdClass}>
                <code className="text-bone">revsentry_session</code>
              </td>
              <td className={tdClass}>
                Keeps you signed in. It holds a signed session token, is readable only by our servers,
                and is not shared with anyone.
              </td>
              <td className={tdClass}>30 days, or until you sign out</td>
            </tr>
          </tbody>
        </table>
        <p>
          It is essential — the service cannot keep you signed in without it — so there is no consent
          banner, because there is nothing optional to consent to.
        </p>
        <p>
          That cookie is the only thing we place on your device. We set nothing in local storage,
          session storage or IndexedDB, and we use no third-party analytics, advertising or tracking
          scripts. If you have visited before and have an old appearance preference stored locally,
          it is no longer read by the site and you can clear it from your browser settings at any
          time.
        </p>
      </LegalSection>

      <LegalSection id="ip" n="05" title="IP addresses and rate limiting">
        <p>
          We record IP addresses for one purpose: limiting how often a given address can try to sign
          in, create an account or reset a password. This is what stops a stolen password list from
          being tried against your account.
        </p>
        <p>
          These records are short-lived. Each one is kept only for the duration of the window it
          polices, and a daily sweep deletes the windows that have closed. We do not use IP addresses
          for analytics, profiling or advertising, and we do not retain them beyond that purpose.
        </p>
        <p>
          Separately, our host derives an approximate country from your IP address so the pricing page
          can show prices in a relevant currency. That country is used for that request and is not
          stored against your account.
        </p>
      </LegalSection>

      <LegalSection id="why" n="06" title="Why we use it">
        <LegalList>
          <li>
            <strong className="text-bone">To provide the service</strong> — connecting to your store,
            computing your daily figures, and sending the alerts you asked for.
          </li>
          <li>
            <strong className="text-bone">To run your account</strong> — signing you in, keeping your
            session secure, and telling you about your trial or subscription.
          </li>
          <li>
            <strong className="text-bone">To take payment</strong> — passing your email and plan to
            Paddle so it can charge you and issue receipts.
          </li>
          <li>
            <strong className="text-bone">To keep the service secure</strong> — rate limiting, abuse
            prevention, and verifying that webhook calls genuinely come from Paddle.
          </li>
          <li>
            <strong className="text-bone">To support you</strong> — answering the email you send us.
          </li>
          <li>
            <strong className="text-bone">To meet our legal obligations</strong> — for example
            retaining billing records where tax law requires it.
          </li>
        </LegalList>
        <p>
          Where the law requires us to name a legal basis: providing the service and running your
          account is performance of our contract with you; security, abuse prevention and support rest
          on our legitimate interest in operating the service safely; and where we rely on consent —
          such as an SMS alert to a number you gave us — you can withdraw it at any time.
        </p>
      </LegalSection>

      <LegalSection id="sharing" n="07" title="Who else sees it">
        <p>
          We do not sell your data and we do not share it for advertising. It reaches the following
          providers because the service cannot run without them, and each one receives only what its
          job requires.
        </p>
        <table className={tableClass}>
          <thead>
            <tr>
              <th className={thClass}>PROVIDER</th>
              <th className={thClass}>WHAT IT RECEIVES</th>
              <th className={thClass}>WHY</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className={tdClass}>Supabase</td>
              <td className={tdClass}>
                Your account record, store records, daily figures and alert history
              </td>
              <td className={tdClass}>Database hosting</td>
            </tr>
            <tr>
              <td className={tdClass}>Vercel</td>
              <td className={tdClass}>Requests to the site, including the IP-derived country header</td>
              <td className={tdClass}>Application hosting</td>
            </tr>
            <tr>
              <td className={tdClass}>Shopify</td>
              <td className={tdClass}>
                Our API credentials and the read requests we make to your store
              </td>
              <td className={tdClass}>The store connection you authorise</td>
            </tr>
            <tr>
              <td className={tdClass}>Paddle</td>
              <td className={tdClass}>
                Your email, account identifier and plan; and the payment details you enter directly
                with Paddle
              </td>
              <td className={tdClass}>Payments, tax and invoicing as merchant of record</td>
            </tr>
            <tr>
              <td className={tdClass}>Anthropic</td>
              <td className={tdClass}>
                Your store&rsquo;s domain and its recent aggregate daily figures — no personal data
                about you or your customers
              </td>
              <td className={tdClass}>
                Generating the automated cause summary (plans that include it)
              </td>
            </tr>
            <tr>
              <td className={tdClass}>Resend</td>
              <td className={tdClass}>Your alert email address and the alert text</td>
              <td className={tdClass}>Delivering email alerts</td>
            </tr>
            <tr>
              <td className={tdClass}>Twilio</td>
              <td className={tdClass}>Your alert phone number and the alert text</td>
              <td className={tdClass}>Delivering SMS alerts, where you have enabled them</td>
            </tr>
            <tr>
              <td className={tdClass}>Slack</td>
              <td className={tdClass}>
                The alert text, posted to a Slack channel operated by us
              </td>
              <td className={tdClass}>Delivering Slack alerts, where you have enabled them</td>
            </tr>
          </tbody>
        </table>
        <p>
          We may also disclose data where we are legally required to, or to establish or defend a
          legal claim. If the service were ever transferred to someone else, your data would move with
          it and we would tell you before that happened.
        </p>
      </LegalSection>

      <LegalSection id="transfers" n="08" title="Where your data is processed">
        <p>
          Our providers operate globally, so your data may be stored and processed outside the country
          you live in — including in the United States and the European Union. Where personal data
          moves out of the UK or EEA, we rely on the safeguards those providers have in place for
          international transfers, such as standard contractual clauses.
        </p>
        <p>
          You can ask us which providers are involved in handling your data, and we will tell you.
        </p>
      </LegalSection>

      <LegalSection id="retention" n="09" title="How long we keep it">
        <table className={tableClass}>
          <thead>
            <tr>
              <th className={thClass}>WHAT</th>
              <th className={thClass}>HOW LONG</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className={tdClass}>Account record</td>
              <td className={tdClass}>
                While your account is open. Deleted when you ask us to close it, except for billing
                records we are required to keep.
              </td>
            </tr>
            <tr>
              <td className={tdClass}>Shopify access token</td>
              <td className={tdClass}>
                Until you uninstall the app. We clear it as soon as Shopify tells us it is gone.
              </td>
            </tr>
            <tr>
              <td className={tdClass}>Daily figures and alert history</td>
              <td className={tdClass}>
                Kept while your store is connected, and after you disconnect so that your history
                survives a reconnection. Deleted when you ask.
              </td>
            </tr>
            <tr>
              <td className={tdClass}>Rate-limit records</td>
              <td className={tdClass}>
                Only for the window they police, then removed by the daily sweep.
              </td>
            </tr>
          </tbody>
        </table>
        <p>
          We retain your store&rsquo;s history after a disconnection deliberately: a merchant who
          pauses monitoring for a season should not lose a year of comparison data. If you would
          rather we deleted it, ask and we will.
        </p>
      </LegalSection>

      <LegalSection id="rights" n="10" title="Your rights">
        <p>Depending on where you live, you may have the right to:</p>
        <LegalList>
          <li>ask for a copy of the personal data we hold about you;</li>
          <li>have inaccurate data corrected;</li>
          <li>ask us to delete your data;</li>
          <li>ask us to restrict or object to certain processing;</li>
          <li>receive your data in a portable format;</li>
          <li>withdraw consent where our processing rests on it; and</li>
          <li>complain to your local data protection authority.</li>
        </LegalList>
        <p>
          To exercise any of these, email{' '}
          <LegalLink href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</LegalLink> from your
          account address. We will respond within 30 days. We do not charge for this.
        </p>
        <p>
          Being straight with you about how it works today: there is no self-serve export or delete
          button in the product. We handle these requests by hand, which is why we ask you to email us
          and why we give ourselves up to 30 days. We will confirm what we have done once it is done.
        </p>
        <p>
          If you are unhappy with how we have handled a request, you have the right to complain to a
          supervisory authority — in the UK, the Information Commissioner&rsquo;s Office; in the EU,
          the authority in your country of residence.
        </p>
      </LegalSection>

      <LegalSection id="security" n="11" title="How we protect it">
        <LegalList>
          <li>Passwords are hashed with scrypt and a per-user salt — we never store the password itself.</li>
          <li>
            Sessions use a signed, httpOnly cookie that only our servers can read, so a script on the
            page cannot take your session.
          </li>
          <li>
            Calls claiming to come from Paddle are rejected unless their signature verifies against our
            webhook secret.
          </li>
          <li>
            The database is reached only from our servers with a key that is never sent to your
            browser.
          </li>
          <li>Traffic to and from the site is encrypted in transit.</li>
        </LegalList>
        <p>
          No service can promise perfect security. If we ever became aware of a breach affecting your
          personal data, we would tell you and the relevant authority as required by law.
        </p>
      </LegalSection>

      <LegalSection id="children" n="12" title="Children">
        <p>
          {LEGAL.product} is a business tool and is not intended for anyone under 18. We do not
          knowingly collect personal data from children. If you believe a child has created an
          account, email {LEGAL.contactEmail} and we will delete it.
        </p>
      </LegalSection>

      <LegalSection id="changes" n="13" title="Changes to this policy">
        <p>
          If we change how we handle personal data, we will update this page and change the
          &ldquo;last updated&rdquo; date at the top. If a change is material — a new category of data,
          a new provider, a new purpose — we will tell you by email before it takes effect.
        </p>
      </LegalSection>

      <LegalSection id="contact" n="14" title="Contact">
        <p>
          Questions, requests and complaints about privacy go to{' '}
          <LegalLink href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</LegalLink>.
        </p>
        <p>
          {LEGAL.operator}
          <br />
          {LEGAL.operatorAddress}
        </p>
      </LegalSection>
    </LegalDoc>
  );
}
