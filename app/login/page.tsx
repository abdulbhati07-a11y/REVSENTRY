'use client';

import { PageShell } from '@/components/ui/PageShell';
import { AuthForm } from '@/components/auth/AuthForm';

export default function LoginPage() {
  return (
    <PageShell showFooter={false}>
      <section className="mx-auto flex min-h-[calc(100vh-5rem)] w-full max-w-[1600px] items-center justify-center px-5 py-16 sm:px-8">
        <AuthForm mode="login" />
      </section>
    </PageShell>
  );
}
