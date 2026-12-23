'use client';

import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { useCurrency } from '@/features/budget/budget-config';
import { ZakatCalculator } from '@/features/budget/zakat-calculator';
import { tr } from '@/lib/i18n';

/** Zakat on its own: zakat al-mal and zakat al-fitr, without the budget around it. */
export function ZakatPage() {
  const { currency } = useCurrency();
  return (
    <AppShell>
      <PageHeader title={tr('Zakat')} description={tr('Zakat al-mal and zakat al-fitr, worked out step by step.')} />
      <ZakatCalculator currency={currency} />
    </AppShell>
  );
}
