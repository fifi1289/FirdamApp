'use client';

import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, ArrowLeftRight, Loader2, ShoppingCart } from 'lucide-react';
import { toast } from 'sonner';

import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { useSavedLocation } from '@/lib/geo/location';
import { fetchPrayerMonth, format12h, parseGregorian, usePrayerSettings, type PrayerDay } from '@/lib/prayer/prayer';
import { useHousehold } from '@/lib/pantry/portions';
import { cn } from '@/lib/utils';
import { loadLibraryRecipes, minutesOf, type RecipeRow } from '@/features/meals/meal-plan-generator';
import { getPlanPantrySummary } from '@/features/meals/pantry-check';
import { guessCategory } from '@/features/groceries/grocery-utils';
import {
  RAMADAN_SLOTS,
  IFTAR_COURSES,
  familyPlan,
  familyDaytime,
  clearWeek,
  autoWeekKey,
  weekOf,
  SLOT_FOR,
  daytimePool,
  type DaytimeSlot,
  ramadanDates,
  ramadanDaysAsPlan,
  loadRamadanFlags,
  ramadanFlags,
  ramadanPool,
  ramadanStartFor,
  ramadanSwap,
  ramadanWeeks,
  type RamadanFamily,
  type RamadanFlags,
  type RamadanSlot,
  type RamadanSwaps,
} from '@/features/ramadan/ramadan-plan';
import { useRecipeTranslationsVersion } from '@/features/recipes/recipe-i18n';
import {
  COURSE_ICON,
  DEFAULT_RAMADAN,
  freezerBatches,
  cooksFromAfternoon,
  ramadanDayMinutes,
  ramadanFreezerDays,
  ramadanFreezerMains,
  ramadanJobs,
  dayPortions,
  ramadanPortions,
  suhoorPortions,
  type FamilySafety,
  type RamadanJob,
  type RamadanSettings,
} from '@/features/ramadan/ramadan-setup';
import { RamadanSetupForm, RamadanSummary, SetupGlyph, ramadanCuisines, useRamadanSettings } from '@/features/ramadan/ramadan-setup-card';
import { householdAllergies, loadRamadanShare, type RamadanShare } from '@/features/ramadan/ramadan-share';
import { RamadanShareCard } from '@/features/ramadan/ramadan-share-card';
import { RamadanDayEaters } from '@/features/ramadan/ramadan-day-eaters';
import { EidCard, FamilyQuranCard } from '@/features/ramadan/ramadan-family-cards';
import { RamadanDayCard } from '@/features/ramadan/ramadan-day-card';
import { RamadanNightsCard } from '@/features/ramadan/ramadan-nights-card';
import { RamadanRecipesTab } from '@/features/ramadan/ramadan-recipes-tab';
import { PantryReminder } from '@/features/ramadan/pantry-reminder';
import type { PantryLike } from '@/lib/pantry/engine';
import type { StoredStage } from '@/features/kitchen-setup/day-plan';
import type { PantryItem } from '@/types/database';
import { locale, tr, trn } from '@/lib/i18n';

type Tab = 'today' | 'plan' | 'recipes' | 'shopping';
/** "18:05 (EST)" → "18:05". */
const hm = (t: string) => t.slice(0, 5);

/** Has Ramadan begun (the family's own date)? */
const isStarted = (start: string) => new Date() >= new Date(`${start}T00:00:00`);

/** Whole days from today to a date. */
const daysUntil = (iso: string) => Math.round((new Date(`${iso}T12:00:00`).getTime() - new Date().setHours(12, 0, 0, 0)) / 86_400_000);

function dayLabel(iso: string) {
  return new Date(`${iso}T12:00:00`).toLocaleDateString(locale(), {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

/** Iftar and suhoor for the whole of Ramadan, laid out like Kitchen: the plan, the recipes, and shopping. */
export function RamadanMeals() {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  // Redraws once French / Arabic recipe names arrive.
  useRecipeTranslationsVersion();
  // Worked out once: a new object on every redraw made the whole month replan on each tap.
  const ramadan = useMemo(() => ramadanStartFor(), []);
  const dates = useMemo(() => (ramadan ? ramadanDates(ramadan.start) : []), [ramadan]);
  const { household } = useHousehold();
  const { location } = useSavedLocation();
  const { settings: prayerSettings, ready: settingsReady } = usePrayerSettings();

  const params = useSearchParams();
  const [tab, setTab] = useState<Tab>((['today', 'plan', 'recipes', 'shopping'] as Tab[]).find((t) => t === params.get('tab')) ?? 'today');
  const { settings: own, save } = useRamadanSettings();
  // One plan for the household: someone else's when you have not set up your own.
  const [share, setShare] = useState<RamadanShare | null | undefined>(undefined);
  const saved = own === undefined || share === undefined ? undefined : (own ?? (share?.shared ? share.settings : null));
  const sharedPlan = !own && !!share?.shared && !!share.settings;
  const [editing, setEditing] = useState(params.get('setup') === '1');
  const [stages, setStages] = useState<Map<string, StoredStage[] | null>>(new Map());
  const [week, setWeek] = useState(() => (ramadan && isStarted(ramadan.start) ? Math.max(0, weekOf(1 + Math.round((new Date().setHours(12, 0, 0, 0) - new Date(`${ramadan.start}T12:00:00`).getTime()) / 86_400_000))) : 0));
  // The buttons answer at once; the new content follows a moment later.
  const shownTab = useDeferredValue(tab);
  const shownWeek = useDeferredValue(week);
  const [recipes, setRecipes] = useState<RecipeRow[] | null>(null);
  const [flags, setFlags] = useState<RamadanFlags | null>(null);
  const [base, setBase] = useState<RamadanFamily>({
    allergies: [],
    diets: [],
    cuisines: [],
  });
  // Has the family answered allergies yet (a family profile exists)? Until then, no plan.
  const [answered, setAnswered] = useState<boolean | null>(null);
  const [seed, setSeed] = useState<string | null>(null);
  const [times, setTimes] = useState<Map<string, { fajr: string; dhuhr?: string; asr?: string; maghrib: string; isha?: string }>>(new Map());
  const [pantry, setPantry] = useState<PantryItem[]>([]);
  const [adding, setAdding] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    loadLibraryRecipes()
      .then(setRecipes)
      .catch((e: Error) => setProblem(e.message));
    // Read-only database function (recipe_enrichment itself is admin-only).
    loadRamadanFlags(supabase)
      .then(setFlags)
      .catch((e: Error) => setProblem(e.message));
    supabase
      .from('meal_preferences')
      .select('allergies, dietary_preferences, cuisine_preferences')
      .maybeSingle()
      .then(
        ({
          data,
        }: {
          data: {
            allergies?: string[] | null;
            dietary_preferences?: string[] | null;
            cuisine_preferences?: unknown;
          } | null;
        }) => (
          setAnswered(!!data),
          setBase({
            allergies: data?.allergies ?? [],
            diets: data?.dietary_preferences ?? [],
            cuisines: Array.from(new Set(Object.values((data?.cuisine_preferences ?? {}) as Record<string, string[]>).flat())),
          })
        )
      );
    supabase.auth.getUser().then(({ data }: { data: { user: { id: string } | null } }) => setSeed(data.user?.id ?? 'family'));
    loadRamadanShare(supabase)
      .then(setShare)
      .catch(() => setShare(null));
    supabase
      .from('pantry_items')
      .select('*')
      .then(({ data }: { data: PantryItem[] | null }) => setPantry(data ?? []));
  }, [supabase]);

  // Fajr and maghrib for each day of Ramadan, from the family's location and prayer settings.
  useEffect(() => {
    if (!location || !settingsReady || !dates.length) return;
    let cancelled = false;
    (async () => {
      try {
        const first = new Date(`${dates[0]}T12:00:00`);
        const last = new Date(`${dates[dates.length - 1]}T12:00:00`);
        const months = [{ month: first.getMonth() + 1, year: first.getFullYear() }];
        if (last.getMonth() !== first.getMonth()) months.push({ month: last.getMonth() + 1, year: last.getFullYear() });
        const all: PrayerDay[] = (await Promise.all(months.map((m) => fetchPrayerMonth(location.latitude, location.longitude, prayerSettings, m)))).flat();
        if (cancelled) return;
        const map = new Map<string, { fajr: string; dhuhr?: string; asr?: string; maghrib: string; isha?: string }>();
        for (const d of all) {
          const g = parseGregorian(d.gregorian.date);
          const iso = `${g.getFullYear()}-${String(g.getMonth() + 1).padStart(2, '0')}-${String(g.getDate()).padStart(2, '0')}`;
          map.set(iso, { fajr: d.timings.Fajr, dhuhr: d.timings.Dhuhr, asr: d.timings.Asr, maghrib: d.timings.Maghrib, isha: d.timings.Isha });
        }
        setTimes(map);
      } catch {
        // Times are a help, not a must: the plan shows without them.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [location, prayerSettings, settingsReady, dates]);

  // Answers: the saved ones, or a start from the family's usual cuisines and size.
  const settings: RamadanSettings = useMemo(
    () =>
      saved ?? {
        ...DEFAULT_RAMADAN,
        cuisines: base.cuisines,
        adults: household ? Math.max(1, household.people - household.children) : DEFAULT_RAMADAN.adults,
        children: 0,
        iftarAdults: household ? Math.max(1, household.people - household.children) : DEFAULT_RAMADAN.adults,
        iftarChildren: household?.children ?? 0,
      },
    [saved, base.cuisines, household]
  );
  const swaps: RamadanSwaps = settings.swaps;
  // Everything but the chosen dishes: choosing one must answer at once.
  const answersKey = JSON.stringify({ ...settings, swaps: undefined });
  const family: RamadanFamily = useMemo(
    () => ({
      ...base,
      // Everyone in the household: the shared plan is safe for all of them.
      allergies: householdAllergies(base.allergies, share ?? null),
      cuisines: settings.cuisines,
      health: settings.health,
      balancedSuhoor: settings.balancedSuhoor,
      budget: settings.kitchenMinutes,
      longSimmer: cooksFromAfternoon(settings),
      portions: ramadanPortions(settings),
      freshSuhoor: settings.cookTimes.includes('suhoor'),
      dayBudget: ramadanDayMinutes(settings, dates, (d) => {
        const t = times.get(d)?.maghrib;
        return t ? hm(t) : null;
      }),
      freezerDays: ramadanFreezerDays(settings, dates),
      freezerMains: ramadanFreezerMains(settings, dates),
      // Evenings free for a little prep: dishes count only what is left to do on the day.
      eveningPrep: !settings.evenings.includes('work') && !settings.evenings.includes('visits'),
    }),
    [base, answersKey, dates, times, share]
  );
  const cuisineList = useMemo(() => (recipes && flags ? ramadanCuisines(recipes.filter((r) => flags.iftar.has(r.id) || flags.suhoor.has(r.id))) : []), [recipes, flags]);
  const ready = !!(recipes && flags && seed && ramadan && saved !== undefined && answered !== null);
  // Only what the family chose, or the weeks they asked Firdam to make. Nothing is worked out
  // while the setup is open: it froze the phone.
  const inSetup = editing || saved === null || answered === false;
  const plan = useMemo(
    () => (ready && !inSetup ? familyPlan(recipes!, flags!, family, dates, `${share?.planUser ?? seed}:${ramadan!.year}`, swaps, settings.courses) : []),
    [ready, inSetup, recipes, flags, family, dates, seed, share, ramadan, swaps, settings.courses]
  );
  const weeks = ramadanWeeks(plan);
  const poolFor = (slot: RamadanSlot) => (recipes && flags ? ramadanPool(slot, recipes, flags, family) : []);

  const swap = (day: number, slot: RamadanSlot) => {
    if (!recipes || !flags || !ramadan) return;
    const next = ramadanSwap(plan, day, slot, poolFor(slot));
    if (!next) return;
    const updated = { ...swaps, [`${day}:${slot}`]: next.id };
    save({ ...settings, swaps: updated }).catch((e: Error) => toast.error(tr('Could not save'), { description: e.message }));
  };

  // Today during Ramadan; before it starts, a look at day 1.
  const todayIso = useMemo(() => {
    const t = new Date();
    return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
  }, []);
  const todayIndex = Math.max(
    0,
    plan.findIndex((d) => d.date === todayIso)
  );
  const today = plan[todayIndex];
  const preview = !!today && today.date !== todayIso;

  // Each recipe's steps with their times (from recipe_stages), for today and tomorrow.
  useEffect(() => {
    const ids = [today, plan[todayIndex + 1]].flatMap((d) => (d ? (['suhoor', ...IFTAR_COURSES] as RamadanSlot[]).map((k) => d[k]?.id) : [])).filter((x): x is string => !!x && !stages.has(x));
    if (!ids.length) return;
    (
      supabase.from as unknown as (t: string) => {
        select: (c: string) => {
          in: (
            k: string,
            v: string[]
          ) => Promise<{
            data: { recipe_id: string; stages: StoredStage[] | null }[] | null;
          }>;
        };
      }
    )
      .call(supabase, 'recipe_stages')
      .select('recipe_id, stages')
      .in('recipe_id', ids)
      .then(({ data }: { data: { recipe_id: string; stages: StoredStage[] | null }[] | null }) =>
        setStages((prev) => {
          const next = new Map(prev);
          for (const id of ids) next.set(id, data?.find((r) => r.recipe_id === id)?.stages ?? null);
          return next;
        })
      );
  }, [today, plan, todayIndex, supabase]); // eslint-disable-line react-hooks/exhaustive-deps

  const batches = useMemo(() => freezerBatches(plan, settings), [plan, settings]);
  const jobs: RamadanJob[] = useMemo(() => {
    if (!today) return [];
    const t = times.get(today.date);
    const tomorrow = plan[todayIndex + 1] ?? null;
    const t2 = tomorrow ? times.get(tomorrow.date) : undefined;
    return ramadanJobs(
      today,
      {
        maghrib: hm(t?.maghrib ?? '18:00'),
        fajrTomorrow: t2 ? hm(t2.fajr) : '05:30',
      },
      stages,
      settings,
      locale().slice(0, 2),
      {
        tomorrow,
        tomorrowMaghrib: t2 ? hm(t2.maghrib) : t ? hm(t.maghrib) : '18:00',
        weekAhead: plan.slice(todayIndex + 1, todayIndex + 8),
        makeAhead: flags?.makeAhead,
        freezeMains: batches.get(today.date),
      }
    );
  }, [today, plan, todayIndex, times, stages, settings, flags, batches]);

  // Breakfast and lunch for those eating during the day.
  const daytime = useMemo(
    () => (ready && !inSetup ? familyDaytime(recipes!, family, dates, `${share?.planUser ?? seed}:${ramadan!.year}`, swaps) : []),
    [ready, inSetup, recipes, family, dates, seed, share, ramadan, swaps]
  );
  const eaterPortions = dayPortions(settings.dayEaters);
  const swapDaytime = (day: number, slot: DaytimeSlot) => {
    if (!recipes) return;
    const pool = daytimePool(slot, recipes, family);
    const at = pool.findIndex((r) => r.id === daytime[day - 1]?.[slot]?.id);
    const next = pool[(at + 1) % pool.length];
    if (next) save({ ...settings, swaps: { ...swaps, [`${day}:${slot}`]: next.id } }).catch((e: Error) => toast.error(tr('Could not save'), { description: e.message }));
  };

  const makeWeek = (w: number) => {
    save({ ...settings, swaps: { ...swaps, [autoWeekKey(w)]: 'auto' } }).catch((e: Error) => toast.error(tr('Could not save'), { description: e.message }));
  };
  const emptyWeek = (w: number) => {
    save({ ...settings, swaps: clearWeek(swaps, w) }).catch((e: Error) => toast.error(tr('Could not save'), { description: e.message }));
  };
  const addRecipe = (day: number, category: keyof typeof SLOT_FOR, id: string) => {
    const slot = SLOT_FOR[category];
    const courses = slot === 'suhoor' || settings.courses.includes(slot) ? settings.courses : IFTAR_COURSES.filter((c) => c === slot || settings.courses.includes(c));
    save({ ...settings, courses, swaps: { ...swaps, [`${day}:${slot}`]: id } }).catch((e: Error) => toast.error(tr('Could not save'), { description: e.message }));
  };
  const weekFilled = (w: number) => (weeks[w] ?? []).some((d) => RAMADAN_SLOTS.some(({ key }) => d[key]) || daytime[d.day - 1]?.breakfast || daytime[d.day - 1]?.lunch);

  // For a tired day: the quickest safe main (the pool already respects allergies and diets).
  const quickMain = useMemo(() => {
    const main = today?.main;
    if (!today || !main || !recipes || !flags || today.frozen || today.again.main || minutesOf(main) <= 30) return null;
    const quick = [...ramadanPool('main', recipes, flags, family)].filter((r) => r.id !== main.id && minutesOf(r) > 0 && minutesOf(r) <= 30).sort((a, b) => minutesOf(a) - minutesOf(b))[0];
    if (!quick) return null;
    return {
      name: quick.name,
      minutes: minutesOf(quick),
      use: () => save({ ...settings, swaps: { ...swaps, [`${today.day}:main`]: quick.id } }).catch((e: Error) => toast.error(tr('Could not save'), { description: e.message })),
    };
  }, [today, recipes, flags, family, settings, swaps, save]);

  // Allergies and diets go to the one family profile, for Kitchen, Lunchbox and Guests too.
  const saveSafety = async (safety: FamilySafety) => {
    const { error } = await supabase.from('meal_preferences').upsert(
      {
        allergies: safety.allergies,
        dietary_preferences: safety.diets,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    );
    if (error) throw new Error(error.message);
    setBase((b) => ({
      ...b,
      allergies: safety.allergies,
      diets: safety.diets,
    }));
    setAnswered(true);
  };

  const addWeekToShopping = async (w: number) => {
    const days = weeks[w];
    if (!days?.length) return;
    setAdding(true);
    try {
      const portions = ramadanPortions(settings);
      const summary = getPlanPantrySummary(ramadanDaysAsPlan(days, portions, portions, { days: daytime, portions: eaterPortions }), pantry);
      const { data: lists } = await supabase.from('grocery_lists').select('id').order('created_at', { ascending: true }).limit(1);
      let listId = lists?.[0]?.id as string | undefined;
      if (!listId) {
        const { data: created, error } = await supabase.from('grocery_lists').insert({ name: 'Weekly groceries' }).select('id').single();
        if (error) throw error;
        listId = created.id;
      }
      const { data: existing } = await supabase.from('grocery_items').select('name').eq('list_id', listId).eq('checked', false);
      const already = new Set((existing ?? []).map((i: { name: string }) => i.name.trim().toLowerCase()));
      const rows = summary.missingIngredients
        .filter((m) => !already.has(m.name.trim().toLowerCase()))
        .map((m) => ({
          list_id: listId!,
          name: m.name,
          quantity: m.missingQuantity > 0 ? Math.round(m.missingQuantity * 100) / 100 : null,
          unit: m.missingUnit || null,
          category: guessCategory(m.name),
          from_meal_plan: true,
          note: tr('Ramadan week {0}', [w + 1]),
        }));
      if (!rows.length) {
        toast.success(tr('Nothing to add'), {
          description: tr('Your pantry and list already cover this week.'),
        });
        return;
      }
      const { error } = await supabase.from('grocery_items').insert(rows);
      if (error) throw error;
      toast.success(tr('Added {0} item{1} to Shopping', [rows.length, rows.length === 1 ? '' : 's']));
    } catch (e) {
      toast.error(tr('Could not update the list'), {
        description: e instanceof Error ? e.message : undefined,
      });
    } finally {
      setAdding(false);
    }
  };

  return (
    <AppShell>
      <Link href="/dashboard/ramadan" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> {tr('Ramadan')}
      </Link>
      <PageHeader title={tr('Our Ramadan day')} description={ramadan ? tr('Ramadan starts around {0}, depending on the moon sighting.', [dayLabel(ramadan.start)]) : undefined} />

      {!problem && (saved === undefined || !recipes || !flags || answered === null) && (
        <p className="py-8 text-center text-sm text-muted-foreground">{tr('Loading…')}</p>
      )}
      {problem && !saved && <p className="text-sm text-destructive">{problem}</p>}
      {saved !== undefined && recipes && flags && answered !== null && (editing || saved === null || !answered) ? (
        <div className="mb-6">
          <RamadanSetupForm
            initial={settings}
            safety={{ allergies: base.allergies, diets: base.diets, answered }}
            cuisines={cuisineList}
            onCancel={saved ? () => setEditing(false) : undefined}
            onSave={async (next, safety) => {
              try {
                await saveSafety(safety);
                // Following the family's plan: answers left as they were keep it shared.
                if (!(sharedPlan && JSON.stringify(next) === JSON.stringify(settings))) await save(next);
                setEditing(false);
                toast.success(tr('Your Ramadan is ready'));
              } catch (e) {
                toast.error(tr('Could not save'), {
                  description: e instanceof Error ? e.message : undefined,
                });
              }
            }}
          />
        </div>
      ) : saved ? (
        <div className="mb-5">
          {sharedPlan && (
            <p className="mb-2 text-sm text-muted-foreground">
              {share?.sharedBy ? tr('This is your family’s plan, shared by {0}. Changing the settings makes a plan of your own.', [share.sharedBy]) : tr('This is your family’s plan. Changing the settings makes a plan of your own.')}
            </p>
          )}
          <RamadanSummary s={saved} onEdit={() => setEditing(true)} />
        </div>
      ) : null}

      {saved && answered ? (
        <>
          <div className="mb-5 flex gap-1 overflow-x-auto border-b" role="tablist">
            {(['today', 'recipes', 'plan', 'shopping'] as Tab[]).map((t) => (
              <button
                key={t}
                role="tab"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className={cn('-mb-px border-b-2 px-4 py-2 text-sm font-semibold', tab === t ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground')}
              >
                {tr(
                  {
                    today: 'My day',
                    plan: 'My week',
                    recipes: 'Recipes',
                    shopping: 'Shopping',
                  }[t]
                )}
              </button>
            ))}
          </div>

          {problem ? (
            <p className="text-sm text-destructive">{problem}</p>
          ) : !ready ? (
            <div className="flex items-center gap-2 py-12 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> {tr('Loading…')}
            </div>
          ) : shownTab === 'today' && preview && today ? (
            // Before Ramadan there is no day to follow yet: a countdown, and what can be prepared now.
            <div className="space-y-4">
              <div className="space-y-3 rounded-2xl border bg-card p-5">
                <h2 className="text-2xl font-extrabold">{tr('Days until Ramadan: {0}', [daysUntil(today.date)])}</h2>
                <p className="text-sm text-muted-foreground">{tr('Around {0}, depending on the moon sighting. Your Ramadan day appears here from the first day.', [dayLabel(today.date)])}</p>
                <div className="flex flex-wrap gap-2">
                  <Button onClick={() => setTab('recipes')}>{tr('Choose recipes')}</Button>
                  <Button variant="outline" onClick={() => setTab('plan')}>
                    {tr('Plan my week')}
                  </Button>
                </div>
              </div>
              {ramadan && <FamilyQuranCard year={ramadan.year} day={today.day} started={false} />}
              <RamadanShareCard />
            </div>
          ) : shownTab === 'today' ? (
            <div className="space-y-4">
              {today && (
                <p className="text-sm text-muted-foreground">
                  {preview ? (location?.name ? tr('Ramadan has not started yet. Here is day 1, {0}, in {1}:', [dayLabel(today.date), location?.name]) : tr('Ramadan has not started yet. Here is day 1, {0}:', [dayLabel(today.date)])) : tr('Day {0} · {1}', [today.day, dayLabel(today.date)])}
                </p>
              )}
              {!location && (
                <p className="text-sm text-muted-foreground">
                  {tr('Set your location in Prayer to time the jobs around fajr and maghrib.')}{' '}
                  <Link href="/dashboard/prayer-times" className="font-semibold text-primary hover:underline">
                    {tr('Prayer')}
                  </Link>
                </p>
              )}
              {today && times.has(today.date) && (
                <RamadanDayCard
                  jobs={jobs}
                  day={{
                    date: today.date,
                    fajr: hm(times.get(today.date)!.fajr),
                    dhuhr: times.get(today.date)!.dhuhr ? hm(times.get(today.date)!.dhuhr!) : null,
                    asr: times.get(today.date)!.asr ? hm(times.get(today.date)!.asr!) : null,
                    maghrib: hm(times.get(today.date)!.maghrib),
                    isha: times.get(today.date)!.isha ? hm(times.get(today.date)!.isha!) : null,
                  }}
                  ramadanDay={today.day}
                  ramadanYear={ramadan!.year}
                  started={!preview}
                  settings={settings}
                  portions={ramadanPortions(settings)}
                  quickMain={quickMain}
                  daytime={daytime[todayIndex]}
                  leftover={todayIndex > 0 ? (plan[todayIndex - 1]?.main ?? null) : null}
                />
              )}
              {today && ramadan && <FamilyQuranCard year={ramadan.year} day={today.day} started={!preview} />}
              {today && ramadan && <EidCard year={ramadan.year} day={today.day} started={!preview} start={ramadan.start} />}
              {today && <RamadanDayEaters value={settings.dayEaters} onChange={(dayEaters) => save({ ...settings, dayEaters }).catch((e: Error) => toast.error(tr('Could not save'), { description: e.message }))} />}
              {settings.reminders && <p className="text-xs text-muted-foreground">{tr('Reminders for these jobs come on your phone in the Firdam app.')}</p>}
              {today && <RamadanNightsCard dates={dates} today={today.date} started={!preview} />}
              <RamadanShareCard />
            </div>
          ) : shownTab === 'plan' ? (
            <>
              <div className="mb-4 flex flex-wrap gap-2">
                {weeks.map((_, i) => (
                  <button
                    key={i}
                    onClick={() => setWeek(i)}
                    className={cn('rounded-full border px-3 py-1 text-sm font-semibold', week === i ? 'border-primary bg-primary text-primary-foreground' : 'hover:bg-muted')}
                  >
                    {tr('Week {0}', [i + 1])}
                  </button>
                ))}
              </div>
              {!location && (
                <p className="mb-4 text-sm text-muted-foreground">
                  {tr('Set your location in Prayer to see fajr and maghrib for each day.')}{' '}
                  <Link href="/dashboard/prayer-times" className="font-semibold text-primary hover:underline">
                    {tr('Prayer')}
                  </Link>
                </p>
              )}
              <div className="mb-4 flex flex-wrap gap-2">
                {weekFilled(shownWeek) ? (
                  <Button variant="ghost" size="sm" onClick={() => emptyWeek(shownWeek)}>
                    {tr('Clear this week')}
                  </Button>
                ) : null}
                {!swaps[autoWeekKey(shownWeek)] && weekFilled(shownWeek) ? (
                  <Button variant="outline" size="sm" onClick={() => makeWeek(shownWeek)}>
                    {tr('Fill the rest for me')}
                  </Button>
                ) : null}
              </div>
              {!weekFilled(shownWeek) && (
                <Card>
                  <CardContent className="space-y-3 p-5 text-center">
                    <p className="font-bold text-foreground">{tr('Nothing chosen for this week yet')}</p>
                    <Button className="w-full" onClick={() => setTab('recipes')}>
                      {tr('Choose recipes')}
                    </Button>
                    <Button variant="outline" className="w-full" onClick={() => makeWeek(shownWeek)}>
                      {tr('Make this week for me')}
                    </Button>
                  </CardContent>
                </Card>
              )}
              <div className="space-y-4">
                {(weekFilled(shownWeek) ? (weeks[shownWeek] ?? []) : []).map((d) => {
                  const t = times.get(d.date);
                  return (
                    <Card key={d.date}>
                      <CardContent className="p-4">
                        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                          <p className="font-bold text-foreground">
                            {tr('Day {0}', [d.day])} · <span className="font-medium text-muted-foreground">{dayLabel(d.date)}</span>
                          </p>
                          {t && <p className="text-xs text-muted-foreground">{tr('Fajr {0} · Maghrib {1}', [format12h(t.fajr), format12h(t.maghrib)])}</p>}
                        </div>
                        <ul className="divide-y">
                          {eaterPortions > 0 &&
                            (['breakfast', 'lunch'] as DaytimeSlot[]).map((key) => {
                              const r = daytime[d.day - 1]?.[key];
                              if (!r) return null;
                              const label = key === 'breakfast' ? tr('Morning meal') : tr('Lunch');
                              return (
                                <li key={key} className="flex items-center gap-3 py-2.5">
                                  {r.image_path ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img src={r.image_path} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
                                  ) : (
                                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                                      <SetupGlyph icon={key === 'breakfast' ? 'egg' : 'utensils'} size={22} />
                                    </span>
                                  )}
                                  <div className="min-w-0 flex-1">
                                    <p className="text-xs text-muted-foreground">
                                      {label} · {tr('{0} min', [minutesOf(r)])}
                                    </p>
                                    <Link href={`/dashboard/recipes/c-${r.id}?portions=${eaterPortions}`} className="block truncate text-sm font-semibold text-foreground hover:text-primary">
                                      {trn(r.name)}
                                    </Link>
                                  </div>
                                  <button type="button" onClick={() => swapDaytime(d.day, key)} aria-label={tr('Swap {0}', [label])} className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground">
                                    <ArrowLeftRight className="h-4 w-4" />
                                  </button>
                                </li>
                              );
                            })}
                          {RAMADAN_SLOTS.map(({ key, label }) => {
                            const r = d[key];
                            // Dates first, whatever the drink.
                            const shown = key === 'drink' ? tr('Dates and a drink') : tr(label);
                            if (!r) return null;
                            return (
                              <li key={key} className="flex items-center gap-3 py-2.5">
                                {r.image_path ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img src={r.image_path} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
                                ) : (
                                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                                    <SetupGlyph icon={COURSE_ICON[key]} size={22} />
                                  </span>
                                )}
                                <div className="min-w-0 flex-1">
                                  <p className="flex items-center gap-1 text-xs text-muted-foreground">
                                    <SetupGlyph icon={COURSE_ICON[key]} size={13} /> {shown} · {d.again[key] ? tr('made yesterday') : tr('{0} min', [minutesOf(r)])}
                                  </p>
                                  <Link href={`/dashboard/recipes/c-${r.id}?portions=${key === 'suhoor' ? suhoorPortions(settings) : ramadanPortions(settings)}`} className="block truncate text-sm font-semibold text-foreground hover:text-primary">
                                    {trn(r.name)}
                                  </Link>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => swap(d.day, key)}
                                  aria-label={tr('Swap {0}', [tr(label)])}
                                  className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
                                >
                                  <ArrowLeftRight className="h-4 w-4" />
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </>
          ) : shownTab === 'recipes' ? (
            recipes && flags ? <RamadanRecipesTab recipes={recipes} flags={flags} family={family} pantry={pantry as unknown as PantryLike[]} week={week} weeks={weeks} onWeek={setWeek} onAdd={addRecipe} /> : null
          ) : (
            <div className="space-y-4">
              <PantryReminder count={pantry.length} />
              <p className="text-sm text-muted-foreground">{tr('Add what a week needs to your shopping list. Your pantry is counted first.')}</p>
              {weeks.map((w, i) => !weekFilled(i) ? null : (
                <Card key={i}>
                  <CardContent className="flex flex-wrap items-center gap-3 p-4">
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-foreground">{tr('Week {0}', [i + 1])}</p>
                      <p className="text-xs text-muted-foreground">
                        {dayLabel(w[0]!.date)} – {dayLabel(w[w.length - 1]!.date)}
                      </p>
                    </div>
                    <Button variant="outline" size="sm" disabled={adding} onClick={() => addWeekToShopping(i)}>
                      <ShoppingCart className="mr-2 h-4 w-4" /> {tr('Add to Shopping')}
                    </Button>
                  </CardContent>
                </Card>
              ))}
              <Link href="/dashboard/ramadan/shopping" className="block rounded-2xl border bg-card p-4 transition-colors hover:bg-muted">
                <span className="block font-bold">{tr('Ramadan shopping')}</span>
                <span className="block text-sm text-muted-foreground">{tr('Dates, drinks, Quran, prayer mats, decorations and Eid gifts')}</span>
              </Link>
            </div>
          )}
        </>
      ) : null}
    </AppShell>
  );
}
