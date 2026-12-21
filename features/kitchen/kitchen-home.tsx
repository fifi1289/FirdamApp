'use client';

import Link from 'next/link';
import { useSetupGate } from '@/features/kitchen-setup/use-setup-gate';
import { useEffect, useMemo, useState } from 'react';
import { Sparkles } from 'lucide-react';

import { tr } from '@/lib/i18n';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { formatDateISO, getStartOfWeek } from '@/features/meals/plan-core';
import { ageLabel, littleChanges } from '@/features/little-plates/little-plates-core';
import { useLittleOnes } from '@/features/little-plates/little-plates-web';

type Slot = { type: string; name: string; image?: string; needsAI?: string; ingredients: string[] };

/**
 * The Meal plan page's own tools, around the week's plan (the same as the phone app):
 * "Today in the kitchen" above it; cooking with what you have, guests and little plates below.
 */
export function KitchenTools({ part }: { part: 'top' | 'bottom' }) {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [slots, setSlots] = useState<Slot[]>([]);
  useSetupGate();

  useEffect(() => {
    if (part !== 'bottom') return;
    const db = supabase as unknown as { from: (t: string) => any };
    const today = formatDateISO(new Date());
    const week = formatDateISO(getStartOfWeek());
    db.from('meal_plans')
      .select('plan_data, created_at')
      .order('created_at', { ascending: false })
      .limit(20)
      .then(({ data }: { data: { plan_data: any }[] | null }) => {
        const plan = (data ?? []).find((p) => p.plan_data?.weekStartDate === week)?.plan_data;
        const meals = plan?.days?.find((d: any) => d.date === today)?.meals ?? [];
        setSlots(meals.map((m: any) => ({ type: m.type, name: m.name, image: m.image, needsAI: m.needsAI, ingredients: (m.ingredients ?? []).map((i: any) => i.name) })));
      });
  }, [supabase, part]);

  const link = (href: string, title: string, sub: string) => (
    <Link href={href} className="flex items-center justify-between rounded-3xl border bg-card p-4 font-bold transition-colors hover:bg-muted">
      <span>
        {title}
        <span className="block text-sm font-normal text-muted-foreground">{sub}</span>
      </span>
      <span aria-hidden>›</span>
    </Link>
  );

  if (part === 'top') {
    return <div className="mb-5">{link('/dashboard/kitchen/today', tr('Today in the kitchen'), tr('What to do and when, around work, rest and prayers.'))}</div>;
  }
  return (
    <div className="mt-6 space-y-4">
      {link('/dashboard/recipes?tab=cook', tr('Cook with what I have'), tr('Pick your meals and what you have: get 3 ideas for each.'))}
      {link('/dashboard/kitchen/guests', tr('Guests'), tr('A menu everyone can eat, and a plan counted back from when they arrive.'))}
      <LittlePlatesCard slots={slots} />
      <div className="flex justify-center">
        <Link href="/dashboard/kitchen/setup" className="text-sm font-bold text-[#855C49] underline-offset-4 hover:underline">
          {tr('Change my kitchen answers ›')}
        </Link>
      </div>
    </div>
  );
}

/** Little Plates: the little one's plate for tonight's dinner (or the next meal of the day). */
function LittlePlatesCard({ slots }: { slots: Slot[] }) {
  const ones = useLittleOnes();
  const eating = ones.filter((o) => o.stage);
  const youngest = eating[0];
  if (!ones.length) {
    return (
      <Link href="/dashboard/family" className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4 transition-colors hover:bg-muted/50">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F3E6D3]">
          <Sparkles className="h-5 w-5 text-[#6B4A1E]" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-bold text-foreground">{tr('Little Plates')}</p>
          <p className="text-xs text-muted-foreground">{tr('Add a little one’s birth date in Family to see baby and toddler versions of your meals.')}</p>
        </div>
      </Link>
    );
  }
  const real = slots.filter((m) => !m.needsAI);
  const target = real.find((m) => m.type === 'dinner') ?? real.find((m) => m.type === 'lunch') ?? real[0];
  const names = eating.map((o) => o.name).join(', ');
  const changes = youngest?.stage && target ? littleChanges(target.ingredients, youngest.stage).filter((c) => c.action !== 'allergen') : [];
  const title = !youngest
    ? tr('Milk only for now')
    : target
      ? target.type === 'dinner'
        ? tr('{0}’s plate tonight', [names])
        : tr('{0}’s plate today', [names])
      : tr('{0}’s plates', [names]);
  const sub = !youngest
    ? tr('{0} is under 6 months: milk only for now. Baby versions start at about 6 months.', [ones.map((o) => o.name).join(', ')])
    : !target
      ? tr('Open any meal to see its baby or toddler version.')
      : changes.length === 1
        ? tr('{0}: 1 change. {1}', [tr(target.name), tr(changes[0].text)])
        : changes.length
          ? tr('{0}: {1} changes, starting with: {2}', [tr(target.name), changes.length, tr(changes[0].text)])
          : tr('{0} is ready for little ones. Just adjust the texture.', [tr(target.name)]);
  return (
    <Link href="/dashboard/meals" className="block space-y-1.5 rounded-3xl bg-[#F3E6D3] p-5 text-[#4A3416] transition-opacity hover:opacity-95">
      <p className="text-xs font-bold tracking-wide text-[#6B4A1E]">
        {youngest ? tr('LITTLE PLATES · {0}', [`${names.toUpperCase()}, ${ageLabel(youngest.months).toUpperCase()}`]) : tr('LITTLE PLATES')}
      </p>
      <p className="text-lg font-extrabold leading-tight">{title}</p>
      <p className="text-sm text-[#6B4A1E]">{sub}</p>
      {youngest && target && <span className="mt-1 inline-block rounded-xl bg-[#6B4A1E] px-3.5 py-2 text-sm font-bold text-white">{tr('See {0}’s plate', [eating[0].name])}</span>}
    </Link>
  );
}
