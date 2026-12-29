'use client';

import Link from 'next/link';
import { MoonStar } from 'lucide-react';

import { ramadanStartFor } from '@/features/ramadan/ramadan-plan';
import { tr } from '@/lib/i18n';

/** Ramadan, first and big on Home: how far it is, and the way in. */
export function RamadanHomeCard({ now }: { now: Date }) {
  const ramadan = ramadanStartFor(now);
  if (!ramadan) return null;
  const days = Math.round((new Date(`${ramadan.start}T12:00:00`).getTime() - new Date(now).setHours(12, 0, 0, 0)) / 86_400_000);
  return (
    <Link href="/dashboard/ramadan/meals" className="mt-5 block rounded-3xl bg-primary p-6 text-primary-foreground shadow-md transition-opacity hover:opacity-95 md:p-8">
      <span className="flex items-center gap-3">
        <MoonStar className="h-8 w-8" />
        <span className="font-display text-3xl font-extrabold md:text-4xl">{tr('Ramadan')}</span>
      </span>
      <span className="mt-3 block text-lg font-semibold">{days > 0 ? tr('Days until Ramadan: {0}', [days]) : tr('Day {0}', [1 - days])}</span>
      <span className="mt-5 block rounded-2xl bg-background py-3.5 text-center text-base font-bold text-foreground">{days > 0 ? tr('Choose your recipes') : tr('See today')}</span>
    </Link>
  );
}
