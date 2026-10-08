'use client';

import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { TechnicalLabel } from '@/components/ui/TechnicalLabel';
import { cn } from '@/lib/utils';

/**
 * Connect-store affordance shown on /app when no live store is linked. Takes a
 * *.myshopify.com domain and hands off to the OAuth install route, which
 * redirects the browser into Shopify's consent screen.
 */
export function ConnectShopify() {
  const [shop, setShop] = useState('');

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const clean = shop.trim().toLowerCase();
    if (!clean) return;
    const domain = clean.includes('.myshopify.com') ? clean : `${clean}.myshopify.com`;
    window.location.href = `/api/shopify/install?shop=${encodeURIComponent(domain)}`;
  }

  return (
    <GlassPanel accent className="p-6">
      <TechnicalLabel dot className="mb-3 text-ember-bright">
        CONNECT YOUR STORE
      </TechnicalLabel>
      <p className="mb-4 max-w-2xl text-sm leading-relaxed text-bone-soft">
        No store is linked to this account yet. Connect a Shopify store to start
        watching real revenue — REVSENTRY ingests orders, checkouts and refunds,
        then arms drop detection and AI cause analysis.
      </p>
      <form className="flex flex-col gap-3 sm:flex-row" onSubmit={handleSubmit}>
        <input
          value={shop}
          onChange={(e) => setShop(e.target.value)}
          type="text"
          placeholder="your-store.myshopify.com"
          className={cn(
            // `flex-1` only from `sm` up. The form is a column below `sm`, and in
            // a column the main axis is vertical — so `flex-1` would set
            // flex-basis:0 on the *height*, overriding `h-11` and collapsing the
            // field to its ~19px content height. Below `sm` the column's default
            // align-items:stretch already fills the width, so nothing is lost.
            'h-11 sm:flex-1 rounded-md border border-bone/10 bg-bone/[0.02] px-3.5 text-sm text-bone',
            'placeholder:text-bone-mute outline-none transition-colors',
            'focus:border-ember/50 focus:bg-bone/[0.03]',
          )}
        />
        <button
          type="submit"
          className={cn(
            'group inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-ember px-6',
            'display text-[0.72rem] tracking-wider2 text-ember-fg transition-transform duration-300 hover:scale-[1.01]',
          )}
          data-cursor="expand"
        >
          CONNECT SHOPIFY
          <ArrowRight
            size={15}
            strokeWidth={2}
            className="transition-transform duration-300 group-hover:translate-x-0.5"
          />
        </button>
      </form>
    </GlassPanel>
  );
}
