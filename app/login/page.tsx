'use client';

import { PageShell } from '@/components/ui/PageShell';
import { AuthForm } from '@/components/auth/AuthForm';
import { AuthAtmosphere } from '@/components/motion/AuthAtmosphere';

/**
 * /login — no scroll to animate against, so the depth is pointer-driven: a
 * locked targeting ring behind the panel that tracks the cursor while the form
 * itself unmasks on mount.
 */
export default function LoginPage() {
  return (
    <PageShell showFooter={false} ambient={false}>
      <section className="relative mx-auto flex min-h-[calc(100vh-5rem)] w-full max-w-[1600px] items-center justify-center px-5 py-16 sm:px-8">
        <AuthAtmosphere variant="signin" />
        <div className="relative w-full max-w-md">
          <AuthForm mode="login" />
        </div>
      </section>
    </PageShell>
  );
}
