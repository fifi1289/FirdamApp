'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';

import { dayMeals, planDay, type DayItem, type DayPlan, type StoredStage } from '@/features/kitchen-setup/day-plan';
import { formatTime, fromRows, type KitchenProfile } from '@/features/kitchen-setup/setup-core';
import { useSetupGate } from '@/features/kitchen-setup/use-setup-gate';
import { insideRamadan } from '@/features/fasting/makeup-core';
import { formatDateISO, getStartOfWeek, tiredTonight, type GeneratedMealPlan } from '@/features/meals/plan-core';
import { loadLibraryRecipes } from '@/features/meals/meal-plan-generator';
import { householdFrom } from '@/lib/pantry/portions';
import { useSavedLocation } from '@/lib/geo/location';
import { getLang, tr, trn } from '@/lib/i18n';
import { guestJobsOn } from '@/features/kitchen-setup/guests-core';
import { fetchPrayerDay, usePrayerSettings } from '@/lib/prayer/prayer';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';

type Db = { from: (t: string) => any };
type PlanMealRow = { id: string; type: string; name: string; image?: string; prepTime: number; cookTime: number; needsAI?: string };

const hhmm = (t?: string) => (t ? t.slice(0, 5) : undefined);

/** "45 min", "1 h 20". */
export function minutesLabel(n: number): string {
  if (n < 60) return tr('{0} min', [n]);
  return tr('{0} h {1}', [Math.floor(n / 60), n % 60 ? String(n % 60).padStart(2, '0') : '']).trim();
}

/** What an item says, translated. Recipe parts come already in the right language. */
export function itemTitle(i: DayItem): string {
  return i.kind === 'ahead' || (i.kind === 'tomorrow' && i.keeps?.hours) ? i.title : tr(i.title);
}

/**
 * Today: every kitchen job at its time, around work, rest and prayers, from the
 * week's meal plan and the kitchen setup answers. The app shows the same plan.
 */
export function TodayPlan() {
  useSetupGate();
  const supabase = useMemo(() => createSupabaseBrowserClient() as unknown as Db, []);
  const lang = getLang();
  const { location } = useSavedLocation();
  const { settings, ready: settingsReady } = usePrayerSettings();
  const [profile, setProfile] = useState<KitchenProfile | null>(null);
  const [meals, setMeals] = useState<{ today: PlanMealRow[]; tomorrow: PlanMealRow[] } | null>(null);
  const [facts, setFacts] = useState<Record<string, { make_ahead: boolean | null; fridge_days: number | null }>>({});
  const [stages, setStages] = useState<Record<string, StoredStage[]>>({});
  const [prayers, setPrayers] = useState<Record<string, string> | null>(null);
  const [week, setWeek] = useState<{ id: string; plan: GeneratedMealPlan } | null>(null);
  const [prefsRow, setPrefsRow] = useState<any>(null);
  const [kitchenRow, setKitchenRow] = useState<any>(null);
  const [version, setVersion] = useState(0);
  const [swapping, setSwapping] = useState(false);
  const [confirmTired, setConfirmTired] = useState(false);

  const now = useMemo(() => new Date(), []);
  const today = formatDateISO(now);
  // Jobs ticked off today, kept in this browser until tomorrow.
  const doneKey = `firdam.kitchen-done.${today}`;
  const [done, setDone] = useState<string[]>([]);
  useEffect(() => {
    try {
      setDone(JSON.parse(localStorage.getItem(doneKey) ?? '[]') as string[]);
    } catch {
      setDone([]);
    }
  }, [doneKey]);
  const tomorrowDate = useMemo(() => {
    const d = new Date(now);
    d.setDate(d.getDate() + 1);
    return d;
  }, [now]);
  const ramadan = insideRamadan(today);

  const [guestJobs, setGuestJobs] = useState<ReturnType<typeof guestJobsOn>>([]);
  useEffect(() => {
    const end = new Date(now);
    end.setDate(end.getDate() + 3);
    supabase
      .from('guest_events')
      .select('event_date, adults, children, steps')
      .gte('event_date', today)
      .lte('event_date', formatDateISO(end))
      .then(({ data }: { data: any[] | null }) => setGuestJobs(guestJobsOn(data ?? [], today)));
  }, [supabase, today, now]);

  useEffect(() => {
    Promise.all([
      supabase.from('kitchen_profiles').select('*').maybeSingle(),
      supabase.from('meal_preferences').select('*').maybeSingle(),
      supabase.from('meal_plans').select('id, plan_data, created_at').order('created_at', { ascending: false }).limit(20),
    ]).then(async ([k, m, plans]: { data: any }[]) => {
      setProfile(fromRows(k.data, m.data));
      setPrefsRow(m.data);
      setKitchenRow(k.data);
      const thisWeek = formatDateISO(getStartOfWeek(now));
      const mine = (plans.data ?? []).find((p: any) => p.plan_data?.weekStartDate === thisWeek);
      setWeek(mine ? { id: mine.id, plan: mine.plan_data } : null);
      const find = (date: string) => {
        const week = formatDateISO(getStartOfWeek(new Date(`${date}T12:00:00`)));
        const plan = (plans.data ?? []).find((p: any) => p.plan_data?.weekStartDate === week)?.plan_data;
        return (plan?.days?.find((d: any) => d.date === date)?.meals ?? []) as PlanMealRow[];
      };
      const t = find(today);
      const tm = find(formatDateISO(tomorrowDate));
      setMeals({ today: t, tomorrow: tm });
      const ids = Array.from(new Set([...t, ...tm].map((x) => x.id).filter((id) => /^[0-9a-f-]{36}$/.test(id))));
      if (!ids.length) return;
      const [f, s] = await Promise.all([
        supabase.from('recipes').select('id, make_ahead, fridge_days').in('id', ids),
        supabase.from('recipe_stages').select('recipe_id, stages').in('recipe_id', ids),
      ]);
      setFacts(Object.fromEntries((f.data ?? []).map((r: any) => [r.id, r])));
      setStages(Object.fromEntries((s.data ?? []).map((r: any) => [r.recipe_id, r.stages])));
    });
  }, [supabase, today, tomorrowDate, now, version]);

  useEffect(() => {
    if (!location || !settingsReady) return;
    fetchPrayerDay(location.latitude, location.longitude, settings)
      .then((d) => setPrayers({ fajr: d.timings.Fajr, dhuhr: d.timings.Dhuhr, asr: d.timings.Asr, maghrib: d.timings.Maghrib, isha: d.timings.Isha }))
      .catch(() => setPrayers({}));
  }, [location, settings, settingsReady]);

  const plan: DayPlan | null = useMemo(() => {
    if (!profile || !meals) return null;
    const opts = { ramadan, ramadanMeals: profile.ramadanMeals, lang, facts, stages };
    const p = Object.fromEntries(Object.entries(prayers ?? {}).map(([k, v]) => [k, hhmm(v.split(' ')[0])]));
    return planDay({
      profile,
      weekday: now.getDay(),
      meals: dayMeals(meals.today, opts),
      tomorrowMeals: dayMeals(meals.tomorrow, opts),
      tomorrowWeekday: tomorrowDate.getDay(),
      prayers: p,
      ramadan,
    });
  }, [profile, meals, facts, stages, prayers, ramadan, lang, now, tomorrowDate]);

  if (!plan) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-label={tr('Loading')} />
      </div>
    );
  }

  const noMeals = !meals?.today.length && !meals?.tomorrow.length;
  const tonight = week?.plan.days.find((d) => d.date === today)?.meals.find((m) => m.type === 'dinner');

  const swapTonight = async () => {
    if (!week || !prefsRow || !tonight) return;
    setSwapping(true);
    try {
      const { data: family } = await supabase.from('family_members').select('birth_date, relationship, portion');
      const portions = (family ?? []).length ? householdFrom(family ?? []).portions : 2;
      const prefs = {
        planningDuration: prefsRow.planning_duration ?? 7,
        mealTypes: prefsRow.meal_types ?? [],
        usePantryFirst: prefsRow.use_pantry_first ?? false,
        dietaryPreferences: prefsRow.dietary_preferences ?? [],
        allergies: prefsRow.allergies ?? [],
        cuisinePreferences: prefsRow.cuisine_preferences ?? {},
        dislikes: kitchenRow?.dislikes ?? [],
      };
      const res = tiredTonight(week.plan, today, 'dinner', await loadLibraryRecipes(), prefs, portions);
      if (!res) {
        toast.error(tr('No quick recipe fits your family’s choices right now.'));
        return;
      }
      const { error } = await supabase
        .from('meal_plans')
        .update({ plan_data: res.plan, updated_at: new Date().toISOString() })
        .eq('id', week.id);
      if (error) throw error;
      toast.success(tr('Tonight: {0}', [tr(res.quick.name)]), {
        description: res.moved ? tr('{0} moved to tomorrow. Your shopping list follows the new plan.', [tr(res.moved.name)]) : undefined,
      });
      setConfirmTired(false);
      setVersion((v) => v + 1);
    } catch {
      toast.error(tr('Couldn’t save. Check your connection and try again.'));
    } finally {
      setSwapping(false);
    }
  };

  const jobKey = (i: DayItem) => `${i.at}|${i.mealId ?? ''}|${i.title}`;
  const toggleDone = (key: string) => {
    const next = done.includes(key) ? done.filter((d) => d !== key) : [...done, key];
    setDone(next);
    try {
      localStorage.setItem(doneKey, JSON.stringify(next));
    } catch {
      /* private mode: kept for this visit */
    }
  };

  return (
    <div className="mx-auto w-full max-w-2xl space-y-4">
      {confirmTired && tonight && !tonight.needsAI ? (
        confirmTired ? (
          <div className="space-y-3 rounded-3xl border bg-card p-4">
            <p className="font-semibold">{tr('We’ll swap {0} for something ready in 20 minutes, and move {0} to tomorrow.', [tr(tonight.name)])}</p>
            <div className="flex gap-2">
              <button type="button" onClick={swapTonight} disabled={swapping} className="h-11 flex-1 rounded-2xl bg-primary font-bold text-primary-foreground disabled:opacity-60">
                {swapping ? <Loader2 className="mx-auto h-4 w-4 animate-spin" /> : tr('Swap it')}
              </button>
              <button type="button" onClick={() => setConfirmTired(false)} className="h-11 flex-1 rounded-2xl border font-bold">
                {tr('Keep my plan')}
              </button>
            </div>
          </div>
        ) : null
      ) : null}

      {guestJobs.length > 0 && (
        <div className="space-y-2 rounded-3xl border bg-card p-4">
          <Link href="/dashboard/kitchen/guests" className="font-bold hover:underline">
            {tr('For your guests')}
          </Link>
          {guestJobs.map((s, n) => (
            <div key={n} className="flex gap-3 text-sm">
              <span className="w-20 shrink-0 text-end font-bold text-muted-foreground">{formatTime(s.at.slice(11), lang)}</span>
              <span className="flex-1">
                {s.kind === 'shop'
                  ? s.count
                    ? tr('Shop: {0} things for {1} people', [s.count, s.people])
                    : tr('Check you have everything')
                  : s.kind === 'arrive'
                    ? tr('Guests arrive')
                    : `${s.label} · ${trn(s.dishName ?? '')}`}
              </span>
            </div>
          ))}
        </div>
      )}

      {noMeals ? (
        <div className="rounded-3xl border bg-card p-6 text-center">
          <p className="font-semibold">{tr('No meals planned for today yet.')}</p>
          <Link href="/dashboard/meals" className="mt-3 inline-flex h-11 items-center rounded-2xl bg-primary px-5 font-bold text-primary-foreground">
            {tr('Plan my week')}
          </Link>
        </div>
      ) : (
        <>
          <ol className="space-y-2">
            {plan.items.filter((i) => i.kind === 'cook' || i.kind === 'ahead').map((i) => (
              <Job key={jobKey(i)} item={i} lang={lang} done={done.includes(jobKey(i))} onToggle={() => toggleDone(jobKey(i))} />
            ))}
          </ol>
          {plan.items.some((i) => i.kind === 'tomorrow') && (
            <>
              <h2 className="pt-2 text-lg font-extrabold">{tr('Tonight, for tomorrow')}</h2>
              <ol className="space-y-2">
                {plan.items.filter((i) => i.kind === 'tomorrow').map((i) => (
                  <Job key={jobKey(i)} item={i} lang={lang} done={done.includes(jobKey(i))} onToggle={() => toggleDone(jobKey(i))} />
                ))}
              </ol>
            </>
          )}
        </>
      )}
      <div className="flex flex-col items-center gap-3 pt-2 text-sm font-bold">
        {tonight && !tonight.needsAI && !confirmTired && (
          <button type="button" onClick={() => setConfirmTired(true)} className="text-[#855C49] hover:underline">
            {tr('I’m tired tonight')}
          </button>
        )}
        <Link href="/dashboard/kitchen/setup" className="text-muted-foreground hover:underline">
          {tr('Change my kitchen answers')}
        </Link>
      </div>
    </div>
  );
}

/** One job: when to start, the dish, how long, and a tick when it's done. */
function Job({ item: i, lang, done, onToggle }: { item: DayItem; lang: string; done: boolean; onToggle: () => void }) {
  return (
    <li className={cn('flex items-center gap-3 rounded-2xl border bg-card p-3', done && 'opacity-55')}>
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={itemTitle(i)}
        onClick={onToggle}
        className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold', done ? 'border-[#4C7A5D] bg-[#4C7A5D] text-white' : 'border-[#D9C8BA]')}
      >
        {done ? '✓' : ''}
      </button>
      <Link href={i.mealId && /^[0-9a-f-]{36}$/.test(i.mealId) ? `/dashboard/recipes/c-${i.mealId}` : '/dashboard/meals'} className="flex min-w-0 flex-1 items-center gap-3">
        <div className="min-w-0 flex-1">
          <div className="text-xs font-bold text-[#4C7A5D]">
            {i.kind === 'tomorrow' ? tr('Tonight') : tr('Start at {0}', [formatTime(i.at, lang)])}
            {i.minutes ? ` · ${minutesLabel(i.minutes)}` : ''}
          </div>
          <div className={cn('font-bold leading-tight', done && 'line-through')}>{itemTitle(i)}</div>
          <div className="truncate text-sm text-muted-foreground">{tr(i.name ?? '')}</div>
        </div>
        {i.image ? <img src={i.image} alt="" className="h-14 w-14 shrink-0 rounded-xl object-cover" /> : null}
      </Link>
    </li>
  );
}
