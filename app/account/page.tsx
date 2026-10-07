'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, CreditCard, LogOut } from 'lucide-react';
import { PageShell } from '@/components/ui/PageShell';
import { Reveal, RevealGroup } from '@/components/motion/Reveal';
import { SplitText } from '@/components/motion/SplitText';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { TechnicalLabel } from '@/components/ui/TechnicalLabel';
import { useAuth } from '@/components/auth/AuthProvider';
import { cn } from '@/lib/utils';

type Account = {
  email: string;
  storeName: string;
  plan: string | null;
  subscriptionStatus: string;
  /** Which billing system holds the subscription — decides which portal opens. */
  billingProvider: 'paddle' | 'stripe' | null;
  hasBilling: boolean;
  alertEmail: string;
  alertPhone: string;
  store: { shopDomain: string; connected: boolean; dropThresholdPct: number } | null;
};

/**
 * /account - a settings desk. The three panels arrive in depth, one behind the
 * next, and the fields inside the alert panel stagger down as the panel lands,
 * so the page assembles itself rather than appearing all at once.
 *
 * No parallax and nothing pinned: this is a form, and controls must never move
 * under a cursor that is reaching for them.
 */
export default function AccountPage() {
  const router = useRouter();
  const { setUser } = useAuth();
  const [acct, setAcct] = useState<Account | null>(null);
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [message, setMessage] = useState<string | null>(null);

  // Local form state
  const [alertEmail, setAlertEmail] = useState('');
  const [alertPhone, setAlertPhone] = useState('');
  const [threshold, setThreshold] = useState(12);

  useEffect(() => {
    let alive = true;
    fetch('/api/account', { credentials: 'include' })
      .then((r) => {
        if (r.status === 401) {
          router.replace('/login');
          return null;
        }
        return r.json();
      })
      .then((d: Account | null) => {
        if (!alive || !d) return;
        setAcct(d);
        setAlertEmail(d.alertEmail);
        setAlertPhone(d.alertPhone);
        setThreshold(d.store?.dropThresholdPct ?? 12);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [router]);

  async function save() {
    setStatus('saving');
    setMessage(null);
    try {
      const res = await fetch('/api/account', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ alertEmail, alertPhone, dropThresholdPct: threshold }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatus('error');
        setMessage(data.error ?? 'Could not save.');
        return;
      }
      setAcct(data);
      setStatus('saved');
      setMessage('Settings saved.');
    } catch {
      setStatus('error');
      setMessage('Network error.');
    }
  }

  async function manageBilling() {
    // The provider comes from the server rather than being assumed: Paddle is
    // what this product bills through now, but an account that predates the
    // migration still has its subscription at Stripe, and only that provider's
    // portal can show it.
    const provider = acct?.billingProvider;
    if (!provider) return;

    const res = await fetch(`/api/${provider}/portal`, {
      method: 'POST',
      credentials: 'include',
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.url) window.location.href = data.url;
    else setMessage(data.error ?? 'Billing portal unavailable.');
  }

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    // Clear it here as well as on the server. `router.refresh()` re-runs the
    // server components but does not unmount the provider, so without this the
    // nav would carry the old user across to the landing page and show
    // DASHBOARD to someone who has just signed out.
    setUser(null);
    router.push('/');
    router.refresh();
  }

  return (
    <PageShell showFooter={false} className="pb-24">
      <section className="mx-auto w-full max-w-3xl px-5 py-12 sm:px-8 md:py-16">
        <Link
          href="/app"
          className="mb-6 inline-flex items-center gap-2 text-sm text-bone-mute transition-colors hover:text-bone"
          data-cursor="expand"
        >
          <ArrowLeft size={14} /> Back to dashboard
        </Link>

        <h1 className="display text-4xl leading-tight text-bone sm:text-5xl">
          <SplitText text="Account" immediate delay={0.18} drop />
        </h1>
        <Reveal variant="fade" immediate delay={0.45}>
          <TechnicalLabel dot className="mt-3 text-ember-bright">
            SETTINGS · ALERTS · BILLING
          </TechnicalLabel>
        </Reveal>

        <div className="mt-10 flex flex-col gap-5 [perspective:1500px]">
          {/* Plan + store overview */}
          <Reveal variant="cinematic-panel" immediate delay={0.55}>
            <GlassPanel accent hover sheen className="p-6">
            <TechnicalLabel className="mb-4 text-bone-soft">OVERVIEW</TechnicalLabel>
            <RevealGroup
              as="dl"
              variant="rise"
              immediate
              delay={0.85}
              stagger={0.06}
              className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2"
            >
              <Row label="EMAIL" value={acct?.email ?? '—'} />
              <Row label="STORE" value={acct?.storeName ?? '—'} />
              <Row label="PLAN" value={acct?.plan ?? 'No plan'} />
              <Row
                label="SUBSCRIPTION"
                value={(acct?.subscriptionStatus ?? 'none').toUpperCase()}
              />
              <Row
                label="SHOPIFY"
                value={
                  acct?.store
                    ? `${acct.store.shopDomain}${acct.store.connected ? ' · CONNECTED' : ''}`
                    : 'Not connected'
                }
              />
            </RevealGroup>
            </GlassPanel>
          </Reveal>

          {/* Alert routing + sensitivity */}
          <Reveal variant="cinematic-panel" immediate delay={0.72}>
            <GlassPanel accent glow hover className="p-6">
            <TechnicalLabel dot className="mb-5 text-ember-bright">
              ALERT SETTINGS
            </TechnicalLabel>
            <RevealGroup
              variant="rise"
              immediate
              delay={1}
              stagger={0.07}
              className="flex flex-col gap-4"
            >
              <Field
                label="ALERT EMAIL"
                type="email"
                placeholder="alerts@store.com"
                value={alertEmail}
                onChange={(e) => setAlertEmail(e.target.value)}
              />
              <Field
                label="ALERT PHONE (SMS · GROWTH+)"
                type="tel"
                placeholder="+1 555 000 1234"
                value={alertPhone}
                onChange={(e) => setAlertPhone(e.target.value)}
              />
              <label className="flex flex-col gap-2" data-reveal-child>
                <span className="tech-label text-bone-mute">
                  DROP THRESHOLD · {threshold}%
                </span>
                <input
                  type="range"
                  min={1}
                  max={40}
                  value={threshold}
                  onChange={(e) => setThreshold(Number(e.target.value))}
                  className="accent-ember"
                />
                <span className="text-[0.72rem] text-bone-mute">
                  A metric moving more than this against its 7-day baseline trips an alert.
                </span>
              </label>

              {message && (
                <p
                  className={cn(
                    'rounded-md border px-3.5 py-2.5 text-[0.8rem] leading-relaxed',
                    status === 'error'
                      ? 'border-ember/40 bg-ember/[0.06] text-bone-soft'
                      : 'border-bone/15 bg-bone/[0.03] text-bone-soft',
                  )}
                >
                  {message}
                </p>
              )}

              <button
                onClick={save}
                disabled={status === 'saving'}
                className={cn(
                  'group mt-1 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-ember',
                  'display text-[0.72rem] tracking-wider2 text-ember-fg transition-transform duration-300 hover:scale-[1.005]',
                  status === 'saving' && 'cursor-not-allowed opacity-60',
                )}
                data-cursor="expand"
                data-reveal-child
              >
                {status === 'saving' ? 'SAVING…' : 'SAVE SETTINGS'}
              </button>
            </RevealGroup>
            </GlassPanel>
          </Reveal>

          {/* Billing + session */}
          <Reveal variant="cinematic-panel" immediate delay={0.89}>
            <GlassPanel accent hover sheen className="p-6">
            <TechnicalLabel className="mb-5 text-bone-soft">BILLING &amp; SESSION</TechnicalLabel>
            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                onClick={manageBilling}
                disabled={!acct?.hasBilling}
                className={cn(
                  'inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full border border-bone/15 px-5',
                  'display text-[0.72rem] tracking-wider2 text-bone transition-colors hover:border-ember/60',
                  !acct?.hasBilling && 'cursor-not-allowed opacity-50',
                )}
                data-cursor="expand"
              >
                <CreditCard size={15} /> MANAGE BILLING
              </button>
              <button
                onClick={logout}
                className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full border border-bone/15 px-5 display text-[0.72rem] tracking-wider2 text-bone-soft transition-colors hover:border-ember/60 hover:text-bone"
                data-cursor="expand"
              >
                <LogOut size={15} /> SIGN OUT
              </button>
            </div>
            {!acct?.hasBilling && (
              <p className="mt-3 text-[0.72rem] text-bone-mute">
                No billing account yet.{' '}
                <Link href="/pricing" className="text-ember-bright hover:text-ember-bright">
                  Choose a plan
                </Link>{' '}
                to enable the portal.
              </p>
            )}
            </GlassPanel>
          </Reveal>
        </div>
      </section>
    </PageShell>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1" data-reveal-child>
      <span className="tech-label text-bone-mute">{label}</span>
      <span className="text-sm text-bone">{value}</span>
    </div>
  );
}

function Field({
  label,
  ...props
}: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex flex-col gap-2" data-reveal-child>
      <span className="tech-label text-bone-mute">{label}</span>
      <input
        {...props}
        className={cn(
          'h-11 rounded-md border border-bone/10 bg-bone/[0.02] px-3.5 text-sm text-bone',
          'placeholder:text-bone-mute outline-none transition-colors',
          'focus:border-ember/50 focus:bg-bone/[0.03]',
        )}
      />
    </label>
  );
}
