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
    <div className="mt-5 rounded-3xl bg-primary p-6 text-primary-foreground shadow-md md:p-8">
      <span className="flex items-center gap-3">
        <MoonStar className="h-8 w-8" />
        <span className="font-display text-3xl font-extrabold md:text-4xl">{tr('Ramadan')}</span>
      </span>
      <span className="mt-3 block text-lg font-semibold">{days > 0 ? tr('Days until Ramadan: {0}', [days]) : tr('Day {0}', [1 - days])}</span>
      <span className="mt-1 block text-sm">{tr('Prayer, Quran, work, children and food, hour by hour.')}</span>
      <Link href="/dashboard/ramadan/meals?tab=today" className="mt-5 block rounded-2xl bg-background py-3.5 text-center text-base font-bold text-foreground">
        {tr('Our Ramadan day')}
      </Link>
      <span className="mt-3 flex gap-3">
        <Link href="/dashboard/quran" className="flex-1 rounded-2xl border border-primary-foreground/40 py-2.5 text-center text-sm font-bold">
          {tr('Quran & duas')}
        </Link>
        <Link href="/dashboard/ramadan/shopping" className="flex-1 rounded-2xl border border-primary-foreground/40 py-2.5 text-center text-sm font-bold">
          {tr('Ramadan shopping')}
        </Link>
      </span>
    </div>
  );
}
