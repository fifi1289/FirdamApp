'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { Clock, Loader2, Moon } from 'lucide-react';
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

  return (
    <div className="mx-auto w-full max-w-2xl space-y-5">
      <div className="grid grid-cols-3 gap-2">
        <Stat label={tr('Morning')} value={minutesLabel(plan.morningMinutes)} />
        <Stat label={tr('Evening')} value={minutesLabel(plan.eveningMinutes)} />
        <Stat label={tr('Rest kept free')} value={plan.rest ? `${formatTime(plan.rest.from, lang)}–${formatTime(plan.rest.to, lang)}` : '—'} />
      </div>

      {tonight && !tonight.needsAI ? (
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
        ) : (
          <button type="button" onClick={() => setConfirmTired(true)} className="h-12 w-full rounded-2xl border bg-card font-bold transition-colors hover:bg-muted">
            {tr('I’m tired tonight')}
          </button>
        )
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
        <ol className="space-y-2">
          {plan.items.map((i, n) => (
            <li key={`${i.at}-${n}`} className="flex items-start gap-3">
              <span className={cn('w-20 shrink-0 pt-3 text-end text-sm font-bold', i.kind === 'prayer' ? 'text-foreground' : 'text-muted-foreground')}>
                {formatTime(i.at, lang)}
              </span>
              <Item item={i} lang={lang} />
            </li>
          ))}
        </ol>
      )}
      <p className="text-center text-xs text-muted-foreground">
        {prayers && Object.keys(prayers).length
          ? tr('Prayer times for your saved location. Cooking times come from your kitchen answers.')
          : tr('Set your location to see prayer times.')}{' '}
        <Link href="/dashboard/kitchen/setup" className="underline">
          {tr('Change my kitchen answers')}
        </Link>
      </p>
      <p className="text-center text-xs text-muted-foreground">{tr('The Firdam app reminds you when it’s time to start each job.')}</p>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-muted px-3 py-2.5">
      <div className="text-xs font-bold text-muted-foreground">{label}</div>
      <div className="text-lg font-extrabold">{value}</div>
    </div>
  );
}

function Item({ item: i, lang }: { item: DayItem; lang: string }) {
  if (i.kind === 'prayer') {
    return (
      <div className="flex flex-1 items-center gap-2 rounded-2xl bg-[#3B2A24] px-4 py-3 font-bold text-[#FFFDF9]">
        <Moon className="h-4 w-4 text-[#C49A6C]" aria-hidden />
        {tr(i.title)}
      </div>
    );
  }
  if (i.kind === 'home') {
    return (
      <div className="flex-1 rounded-2xl border border-dashed border-[#C49A6C] px-4 py-3 font-semibold text-muted-foreground">
        {tr(i.title)}
        {i.until ? ` · ${tr('until {0}', [formatTime(i.until, lang)])}` : ''}
      </div>
    );
  }
  const when = i.kind === 'tomorrow' ? tr('For tomorrow') : i.kind === 'ahead' ? tr('Get ahead') : null;
  return (
    <Link href={i.mealId && /^[0-9a-f-]{36}$/.test(i.mealId) ? `/dashboard/recipes/c-${i.mealId}` : '/dashboard/meals'} className="flex flex-1 items-center gap-3 rounded-2xl border bg-card p-3 transition-colors hover:bg-muted">
      {i.image ? <img src={i.image} alt="" className="h-14 w-14 shrink-0 rounded-xl object-cover" /> : <span className="h-14 w-14 shrink-0 rounded-xl bg-muted" />}
      <div className="min-w-0 flex-1">
        {when && <div className="text-xs font-bold text-[#4C7A5D]">{when}</div>}
        <div className="font-bold leading-tight">{itemTitle(i)}</div>
        <div className="truncate text-sm text-muted-foreground">{tr(i.name ?? '')}</div>
        {i.readyAt && <div className="text-xs font-semibold text-[#7A3229]">{tr('Ready around {0}. Next time, cook it the evening before.', [formatTime(i.readyAt, lang)])}</div>}
        {i.keeps?.hours ? <div className="text-xs text-muted-foreground">{tr('Keeps up to {0} h in the fridge', [i.keeps.hours])}</div> : null}
        {i.keeps?.days ? <div className="text-xs text-muted-foreground">{tr('Keeps up to {0} days in the fridge', [i.keeps.days])}</div> : null}
      </div>
      {i.minutes ? (
        <span className="flex shrink-0 items-center gap-1 text-sm font-bold text-[#4C7A5D]">
          <Clock className="h-3.5 w-3.5" aria-hidden />
          {minutesLabel(i.minutes)}
        </span>
      ) : null}
    </Link>
  );
}
