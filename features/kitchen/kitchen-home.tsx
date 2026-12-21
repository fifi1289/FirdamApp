'use client';

import Link from 'next/link';
import { useSetupGate } from '@/features/kitchen-setup/use-setup-gate';
import { useEffect, useMemo, useState } from 'react';
import { CalendarClock, Package, ShoppingBasket, Sparkles, Users } from 'lucide-react';

import { tr } from '@/lib/i18n';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { formatDateISO, getStartOfWeek } from '@/features/meals/plan-core';
import { ageLabel, littleChanges } from '@/features/little-plates/little-plates-core';
import { useLittleOnes } from '@/features/little-plates/little-plates-web';

type Slot = { type: string; name: string; image?: string; needsAI?: string; ingredients: string[] };

/**
 * The Meal plan page's own tools (the same as the phone app): four feature tiles above the
 * week (Today in the kitchen, Cook with what I have, Guests, Lunchboxes coming soon) and
 * Little Plates below it, for families with a little one.
 */
export function KitchenTools({ part }: { part: 'top' | 'bottom' }) {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [lunchSoon, setLunchSoon] = useState(false);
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

  if (part === 'top') {
    const tile = (href: string | null, title: string, sub: string, bg: string, ink: string, Icon: typeof Sparkles) => {
      const body = (
        <>
          <Icon className="h-6 w-6" aria-hidden />
          <span className="mt-2 block text-[15px] font-extrabold">{tr(title)}</span>
          <span className="block text-[13px] opacity-85">{href ? tr(sub) : tr('Coming soon')}</span>
        </>
      );
      const cls = 'block min-h-[116px] rounded-[20px] p-4 text-left transition-opacity hover:opacity-90';
      return href ? (
        <Link key={title} href={href} className={cls} style={{ background: bg, color: ink }}>
          {body}
        </Link>
      ) : (
        <button key={title} type="button" onClick={() => setLunchSoon(true)} className={cls} style={{ background: bg, color: ink }}>
          {body}
        </button>
      );
    };
    return (
      <div className="mb-6">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {tile('/dashboard/kitchen/today', 'Today in the kitchen', 'What to prepare, and when', '#F1E6DA', '#4A2F24', CalendarClock)}
          {tile('/dashboard/recipes?tab=cook', 'Cook with what I have', '3 ideas from your kitchen', '#E4EBDD', '#2C4224', ShoppingBasket)}
          {tile('/dashboard/kitchen/guests', 'Guests', 'A menu and a plan', '#E8E1EE', '#3B2D4A', Users)}
          {tile(null, 'Lunchboxes', '', '#EDEAE6', '#5E5048', Package)}
        </div>
        {lunchSoon && <p className="mt-2 text-sm font-semibold text-[#855C49]">{tr('Lunchboxes for grown-ups and children are on their way.')}</p>}
      </div>
    );
  }
  return (
    <div className="mt-6">
      <LittlePlatesCard slots={slots} />
    </div>
  );
}

/** Little Plates: the little one's plate for tonight's dinner (or the next meal of the day). */
function LittlePlatesCard({ slots }: { slots: Slot[] }) {
  const ones = useLittleOnes();
  const eating = ones.filter((o) => o.stage);
  const youngest = eating[0];
  // Only for families with a little one; the others never see it.
  if (!ones.length) return null;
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
