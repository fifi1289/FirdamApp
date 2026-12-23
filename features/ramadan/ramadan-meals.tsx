'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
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
  buildRamadanPlan,
  ramadanDates,
  ramadanDaysAsPlan,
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
import type { PantryItem } from '@/types/database';
import { locale, tr, trn } from '@/lib/i18n';

type Tab = 'plan' | 'recipes' | 'shopping';
const swapsKey = (year: number) => `firdam.ramadan.swaps.${year}`;

function dayLabel(iso: string) {
  return new Date(`${iso}T12:00:00`).toLocaleDateString(locale(), { weekday: 'short', day: 'numeric', month: 'short' });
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
  const { settings, ready: settingsReady } = usePrayerSettings();

  const [tab, setTab] = useState<Tab>('plan');
  const [week, setWeek] = useState(0);
  const [recipes, setRecipes] = useState<RecipeRow[] | null>(null);
  const [flags, setFlags] = useState<RamadanFlags | null>(null);
  const [family, setFamily] = useState<RamadanFamily>({ allergies: [], diets: [], cuisines: [] });
  const [seed, setSeed] = useState<string | null>(null);
  const [swaps, setSwaps] = useState<RamadanSwaps>({});
  const [times, setTimes] = useState<Map<string, { fajr: string; maghrib: string }>>(new Map());
  const [pantry, setPantry] = useState<PantryItem[]>([]);
  const [adding, setAdding] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    loadLibraryRecipes()
      .then(setRecipes)
      .catch((e: Error) => setProblem(e.message));
    // Read-only database function (recipe_enrichment itself is admin-only).
    const rpc = supabase.rpc as unknown as (fn: string) => Promise<{ data: unknown; error: { message: string } | null }>;
    rpc.call(supabase, 'ramadan_recipe_flags').then(({ data, error }) => {
      if (error) setProblem(error.message);
      else setFlags(ramadanFlags((data ?? []) as Parameters<typeof ramadanFlags>[0]));
    });
    supabase
      .from('meal_preferences')
      .select('allergies, dietary_preferences, cuisine_preferences')
      .maybeSingle()
      .then(({ data }: { data: { allergies?: string[] | null; dietary_preferences?: string[] | null; cuisine_preferences?: unknown } | null }) =>
        setFamily({
          allergies: data?.allergies ?? [],
          diets: data?.dietary_preferences ?? [],
          cuisines: Array.from(new Set(Object.values((data?.cuisine_preferences ?? {}) as Record<string, string[]>).flat())),
        })
      );
    supabase.auth.getUser().then(({ data }: { data: { user: { id: string } | null } }) => setSeed(data.user?.id ?? 'family'));
    supabase
      .from('pantry_items')
      .select('*')
      .then(({ data }: { data: PantryItem[] | null }) => setPantry(data ?? []));
  }, [supabase]);

  useEffect(() => {
    if (!ramadan) return;
    try {
      setSwaps(JSON.parse(localStorage.getItem(swapsKey(ramadan.year)) ?? '{}'));
    } catch {
      setSwaps({});
    }
  }, [ramadan?.year]); // eslint-disable-line react-hooks/exhaustive-deps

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
        const all: PrayerDay[] = (await Promise.all(months.map((m) => fetchPrayerMonth(location.latitude, location.longitude, settings, m)))).flat();
        if (cancelled) return;
        const map = new Map<string, { fajr: string; maghrib: string }>();
        for (const d of all) {
          const g = parseGregorian(d.gregorian.date);
          const iso = `${g.getFullYear()}-${String(g.getMonth() + 1).padStart(2, '0')}-${String(g.getDate()).padStart(2, '0')}`;
          map.set(iso, { fajr: d.timings.Fajr, maghrib: d.timings.Maghrib });
        }
        setTimes(map);
      } catch {
        // Times are a help, not a must: the plan shows without them.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [location, settings, settingsReady, dates]);

  const ready = !!(recipes && flags && seed && ramadan);
  const plan = useMemo(
    () => (ready ? buildRamadanPlan(recipes!, flags!, family, dates, `${seed}:${ramadan!.year}`, swaps) : []),
    [ready, recipes, flags, family, dates, seed, ramadan, swaps]
  );
  const weeks = ramadanWeeks(plan);
  const pools = useMemo(() => {
    if (!recipes || !flags) return null;
    const p = {} as Record<RamadanSlot, RecipeRow[]>;
    for (const { key } of RAMADAN_SLOTS) p[key] = ramadanPool(key, recipes, flags, family);
    return p;
  }, [recipes, flags, family]);

  const swap = (day: number, slot: RamadanSlot) => {
    if (!pools || !ramadan) return;
    const next = ramadanSwap(plan, day, slot, pools[slot]);
    if (!next) return;
    const updated = { ...swaps, [`${day}:${slot}`]: next.id };
    setSwaps(updated);
    try {
      localStorage.setItem(swapsKey(ramadan.year), JSON.stringify(updated));
    } catch {
      // private browsing: the swap still shows until the page is closed
    }
  };

  const addWeekToShopping = async (w: number) => {
    const days = weeks[w];
    if (!days?.length) return;
    setAdding(true);
    try {
      const portions = household?.portions ?? 2;
      const summary = getPlanPantrySummary(ramadanDaysAsPlan(days, portions), pantry);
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
        toast.success(tr('Nothing to add'), { description: tr('Your pantry and list already cover this week.') });
        return;
      }
      const { error } = await supabase.from('grocery_items').insert(rows);
      if (error) throw error;
      toast.success(tr('Added {0} item{1} to Shopping', [rows.length, rows.length === 1 ? '' : 's']));
    } catch (e) {
      toast.error(tr('Could not update the list'), { description: e instanceof Error ? e.message : undefined });
    } finally {
      setAdding(false);
    }
  };

  return (
    <AppShell>
      <Link href="/dashboard/ramadan" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> {tr('Ramadan')}
      </Link>
      <PageHeader
        title={tr('Iftar and suhoor')}
        description={ramadan ? tr('Ramadan starts around {0}, depending on the moon sighting.', [dayLabel(ramadan.start)]) : undefined}
      />

      <div className="mb-5 flex gap-1 border-b" role="tablist">
        {(['plan', 'recipes', 'shopping'] as Tab[]).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={cn('-mb-px border-b-2 px-4 py-2 text-sm font-semibold', tab === t ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground')}
          >
            {tr({ plan: 'Plan', recipes: 'Recipes', shopping: 'Shopping' }[t])}
          </button>
        ))}
      </div>

      {problem ? (
        <p className="text-sm text-destructive">{problem}</p>
      ) : !ready ? (
        <div className="flex items-center gap-2 py-12 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> {tr('Planning your month…')}
        </div>
      ) : tab === 'plan' ? (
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
          <div className="space-y-4">
            {(weeks[week] ?? []).map((d) => {
              const t = times.get(d.date);
              return (
                <Card key={d.date}>
                  <CardContent className="p-4">
                    <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                      <p className="font-bold text-foreground">
                        {tr('Day {0}', [d.day])} · <span className="font-medium text-muted-foreground">{dayLabel(d.date)}</span>
                      </p>
                      {t && (
                        <p className="text-xs text-muted-foreground">
                          {tr('Fajr {0} · Maghrib {1}', [format12h(t.fajr), format12h(t.maghrib)])}
                        </p>
                      )}
                    </div>
                    <ul className="divide-y">
                      {RAMADAN_SLOTS.map(({ key, label }) => {
                        const r = d[key];
                        if (!r) return null;
                        return (
                          <li key={key} className="flex items-center gap-3 py-2.5">
                            {r.image_path ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={r.image_path} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
                            ) : (
                              <span className="h-12 w-12 shrink-0 rounded-lg bg-muted" />
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-muted-foreground">
                                {tr(label)} · {tr('{0} min', [minutesOf(r)])}
                              </p>
                              <Link href={`/dashboard/recipes/c-${r.id}`} className="block truncate text-sm font-semibold text-foreground hover:text-primary">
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
      ) : tab === 'recipes' ? (
        <div className="space-y-6">
          {pools &&
            (['suhoor', 'iftar', 'starter'] as RamadanSlot[]).map((slot) => (
              <section key={slot}>
                <h2 className="mb-3 font-bold text-foreground">
                  {tr({ suhoor: 'For suhoor', iftar: 'For iftar', starter: 'Soups and starters' }[slot])}{' '}
                  <span className="text-sm font-medium text-muted-foreground">({pools[slot].length})</span>
                </h2>
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                  {pools[slot].slice(0, 24).map((r) => (
                    <li key={r.id}>
                      <Link href={`/dashboard/recipes/c-${r.id}`} className="block overflow-hidden rounded-2xl border bg-card hover:bg-muted">
                        {r.image_path ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={r.image_path} alt="" className="aspect-[4/3] w-full object-cover" />
                        ) : (
                          <span className="block aspect-[4/3] w-full bg-muted" />
                        )}
                        <span className="block px-3 pt-2 text-sm font-semibold text-foreground">{trn(r.name)}</span>
                        <span className="block px-3 pb-3 text-xs text-muted-foreground">
                          {r.cuisine?.name ? `${trn(r.cuisine.name)} · ` : ''}
                          {tr('{0} min', [minutesOf(r)])}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">{tr('Add what each week of your plan needs to your shopping list. Your pantry is counted first.')}</p>
          {weeks.map((w, i) => (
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
    </AppShell>
  );
}
