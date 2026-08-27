'use client';

import { PageShell } from '@/components/ui/PageShell';
import { AuthForm } from '@/components/auth/AuthForm';
import { AuthAtmosphere } from '@/components/motion/AuthAtmosphere';

/**
 * /signup — the same pointer-driven depth as login, but a different scene: an
 * opening aperture over a hairline field rather than a targeting ring, so the
 * two auth screens do not read as one page twice.
 */
export default function SignupPage() {
  return (
    <PageShell showFooter={false} ambient={false}>
      <section className="relative mx-auto flex min-h-[calc(100vh-5rem)] w-full max-w-[1600px] items-center justify-center px-5 py-16 sm:px-8">
        <AuthAtmosphere variant="create" />
        <div className="relative w-full max-w-md">
          <AuthForm mode="signup" />
        </div>
      </section>
    </PageShell>
  );
}
