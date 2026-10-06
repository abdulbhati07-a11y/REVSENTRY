'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { TechnicalLabel } from '@/components/ui/TechnicalLabel';
import { Reveal, RevealGroup } from '@/components/motion/Reveal';
import { SplitText } from '@/components/motion/SplitText';
import { cn } from '@/lib/utils';

type Mode = 'login' | 'signup';

/**
 * Auth form (login / signup) wired to /api/auth/*. On success the server sets an
 * httpOnly session cookie and we route to /app. Styled to match the REVSENTRY
 * cinematic surface.
 *
 * Entrance only — these screens do not scroll, so the panel unmasks on mount,
 * the headline rises line by line, and the fields cascade in behind it.
 */
export function AuthForm({ mode }: { mode: Mode }) {
  const isSignup = mode === 'signup';
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;
    setError(null);
    setLoading(true);

    const form = new FormData(e.currentTarget);
    const payload = {
      email: String(form.get('email') ?? ''),
      password: String(form.get('password') ?? ''),
      ...(isSignup ? { storeName: String(form.get('storeName') ?? '') } : {}),
    };

    try {
      const res = await fetch(`/api/auth/${isSignup ? 'signup' : 'login'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? 'Something went wrong. Try again.');
        setLoading(false);
        return;
      }
      router.push('/app');
      router.refresh();
    } catch {
      setError('Network error. Check your connection and try again.');
      setLoading(false);
    }
  }

  return (
    <Reveal variant="mask" immediate delay={0.12}>
      <GlassPanel accent glow className="w-full max-w-md p-8 sm:p-10">
        <Reveal variant="fade" immediate delay={0.45}>
          <TechnicalLabel dot className="mb-6 text-ember-bright">
            {isSignup ? 'CREATE ACCOUNT · FREE' : 'WELCOME BACK'}
          </TechnicalLabel>
        </Reveal>

        <h1 className="display text-4xl leading-tight text-bone">
          <SplitText
            text={isSignup ? 'Start watching\nyour revenue.' : 'Sign in to\nREVSENTRY.'}
            by="line"
            immediate
            delay={0.55}
            drop
          />
        </h1>

        <RevealGroup
          as="div"
          variant="rise"
          immediate
          delay={0.7}
          stagger={0.075}
          className="contents"
        >
          <form className="mt-8 flex flex-col gap-4" onSubmit={handleSubmit}>
            {isSignup && (
              <Field
                label="STORE NAME"
                name="storeName"
                type="text"
                placeholder="Aero Supply Co."
              />
            )}
            <Field label="EMAIL" name="email" type="email" placeholder="you@store.com" required />
            <Field
              label="PASSWORD"
              name="password"
              type="password"
              placeholder="••••••••••"
              required
              minLength={isSignup ? 8 : undefined}
            />

            {error && (
              <p className="rounded-md border border-ember/30 bg-ember/[0.06] px-3.5 py-2.5 text-[0.8rem] leading-relaxed text-bone-soft">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              data-reveal-child
              className={cn(
                'group mt-2 inline-flex h-12 items-center justify-center gap-2 rounded-full bg-ember',
                'display text-[0.78rem] tracking-wider2 text-ember-fg transition-transform duration-300 hover:scale-[1.01]',
                loading && 'cursor-not-allowed opacity-60',
              )}
              data-cursor="expand"
            >
              {loading
                ? isSignup
                  ? 'CREATING…'
                  : 'SIGNING IN…'
                : isSignup
                  ? 'CREATE FREE ACCOUNT'
                  : 'SIGN IN'}
              <ArrowRight
                size={16}
                strokeWidth={2}
                className="transition-transform duration-300 group-hover:translate-x-0.5"
              />
            </button>
          </form>
        </RevealGroup>

        <Reveal variant="fade" immediate delay={1}>
          <p className="mt-6 text-sm text-bone-mute">
            {isSignup ? (
              <>
                Already have an account?{' '}
                <Link
                  href="/login"
                  className="text-ember-bright hover:text-ember-bright"
                  data-cursor="expand"
                >
                  Sign in
                </Link>
              </>
            ) : (
              <>
                New to REVSENTRY?{' '}
                <Link
                  href="/signup"
                  className="text-ember-bright hover:text-ember-bright"
                  data-cursor="expand"
                >
                  Create a free account
                </Link>
              </>
            )}
          </p>
        </Reveal>
      </GlassPanel>
    </Reveal>
  );
}

function Field({
  label,
  ...props
}: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label data-reveal-child className="flex flex-col gap-2">
      <span className="tech-label text-[0.55rem] text-bone-mute">{label}</span>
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
