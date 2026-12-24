'use client';

import { useState } from 'react';
import Link from 'next/link';

import { UpgradeDialog } from '@/components/plan/upgrade-prompt';
import { usePlan } from '@/lib/plan/plan';
import { SetupGlyph } from '@/features/ramadan/ramadan-setup-card';
import { tr } from '@/lib/i18n';

/**
 * Before shopping: a reminder to add what the family already has, so it comes off the
 * list. Scanning a receipt is Firdam Family only (free plans see the upgrade).
 */
export function PantryReminder({ count }: { count: number }) {
  const { isPaid } = usePlan();
  const [upgrade, setUpgrade] = useState(false);
  return (
    <div className="space-y-3 rounded-2xl border-2 border-primary/30 bg-primary/5 p-4">
      <p className="flex items-center gap-2 font-bold text-foreground">
        <SetupGlyph icon="bag" size={20} /> {tr('Before you shop: is your pantry up to date?')}
      </p>
      <p className="text-sm text-muted-foreground">
        {count
          ? tr('Your pantry has {0} items. Add anything else you already have, so it comes off your list.', [count])
          : tr('Your pantry is empty, so everything goes on your list. Add what you already have first.')}
      </p>
      <div className="flex flex-wrap gap-2">
        <Link href="/dashboard/pantry" className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
          <SetupGlyph icon="house" size={16} /> {tr('Add to my pantry')}
        </Link>
        {isPaid ? (
          <Link href="/dashboard/pantry?scan=1" className="inline-flex items-center gap-1.5 rounded-full border-2 border-border bg-card px-4 py-2 text-sm font-semibold hover:border-primary/40">
            <SetupGlyph icon="receipt" size={16} /> {tr('Scan a receipt')}
          </Link>
        ) : (
          <button type="button" onClick={() => setUpgrade(true)} className="inline-flex items-center gap-1.5 rounded-full border-2 border-border bg-card px-4 py-2 text-sm font-semibold hover:border-primary/40">
            <SetupGlyph icon="receipt" size={16} /> {tr('Scan a receipt')} <span className="rounded-full bg-muted px-2 py-0.5 text-xs">{tr('Firdam Family')}</span>
          </button>
        )}
      </div>
      <UpgradeDialog
        open={upgrade}
        onOpenChange={setUpgrade}
        title={tr('Scan receipts with Firdam Family')}
        description={tr('Firdam Family reads your receipts and puts the food in your pantry, up to 30 a month. On the free plan, add food with quick add.')}
      />
    </div>
  );
}
