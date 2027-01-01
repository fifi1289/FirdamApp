import { router, useLocalSearchParams } from 'expo-router';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/art';
import { showAlert } from '@/components/firdam-alert';
import { Chip, Photo, Segmented } from '@/components/kitchen-ui';
import { Button, Card, T } from '@/components/ui';
import { addShoppingItems, loadRecipes, shoppingForPlan, type RecipeRow } from '@/lib/kitchen';
import { refreshShopping, useKitchen } from '@/lib/kitchen-store';
import { formatTime, timesFor, usePrayerSettings } from '@/lib/prayer';
import { supabase } from '@/lib/supabase';
import { locale, tr } from '@/lib/i18n';
import { minutesOf } from '@/shared/plan-core';
import {
  IFTAR_COURSES,
  RAMADAN_SLOTS,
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
  type RamadanFlags,
  type RamadanSlot,
  type RamadanSwaps,
} from '@/shared/ramadan-plan';
import {
  COURSE_ICON,
  DEFAULT_RAMADAN,
  dayPortions,
  freezerBatches,
  ramadanJobs,
  ramadanPortions,
  suhoorPortions,
  type RamadanJob,
  type RamadanSettings,
} from '@/shared/ramadan-setup';
import type { StoredStage } from '@/shared/day-plan';
import { RamadanSetupForm, RamadanSummary, SetupGlyph, ramadanCuisines, useRamadanSettings } from '@/components/ramadan-setup';
import { EidCard, FamilyQuranCard } from '@/components/ramadan-family-cards';
import { RamadanDayCard } from '@/components/ramadan-day-card';
import { RamadanDayEaters } from '@/components/ramadan-day-eaters';
import { RamadanShareCard } from '@/components/ramadan-share-card';
import { RamadanNightsCard } from '@/components/ramadan-nights-card';
import { loadRamadanShare, type RamadanShare } from '@/shared/ramadan-share';
import { hhmm, ramadanFamily } from '@/lib/ramadan-family';
import { askForAlerts } from '@/lib/adhan-alerts';
import { refreshRamadanReminders } from '@/lib/ramadan-reminders';
import { RamadanRecipes } from '@/components/ramadan-recipes';
import { PantryReminder } from '@/components/pantry-reminder';
import type { PantryLike } from '@/shared/pantry-engine';
import { colors } from '@/theme';

type Tab = 'today' | 'plan' | 'recipes' | 'shopping';
const isoOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** Has Ramadan begun (the family's own date)? */
const isStarted = (start: string) => new Date() >= new Date(`${start}T00:00:00`);

/** Whole days from today to a date. */
const daysUntil = (iso: string) => Math.round((new Date(`${iso}T12:00:00`).getTime() - new Date().setHours(12, 0, 0, 0)) / 86_400_000);
const dayLabel = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString(locale(), { weekday: 'short', day: 'numeric', month: 'short' });

/** Iftar and suhoor for the whole of Ramadan, laid out like Kitchen: the plan, the recipes, and shopping. */
export default function RamadanMeals() {
  const k = useKitchen();
  const { settings: prayer } = usePrayerSettings();
  // Worked out once: a new object on every redraw made the whole month replan on each tap.
  const ramadan = useMemo(() => ramadanStartFor(), []);
  const dates = useMemo(() => (ramadan ? ramadanDates(ramadan.start) : []), [ramadan]);

  const params = useLocalSearchParams<{ tab?: string; setup?: string }>();
  const [tab, setTab] = useState<Tab>((['today', 'plan', 'recipes', 'shopping'] as Tab[]).find((t) => t === params.tab) ?? 'today');
  const { settings: own, save } = useRamadanSettings();
  // One plan for the household: someone else's when you have not set up your own.
  const [share, setShare] = useState<RamadanShare | null | undefined>(undefined);
  const saved = own === undefined || share === undefined ? undefined : (own ?? (share?.shared ? share.settings : null));
  const sharedPlan = !own && !!share?.shared && !!share.settings;
  const [editing, setEditing] = useState(params.setup === '1');
  const [stages, setStages] = useState<Map<string, StoredStage[] | null>>(new Map());
  const [week, setWeek] = useState(() => (ramadan && isStarted(ramadan.start) ? Math.max(0, weekOf(1 + Math.round((new Date().setHours(12, 0, 0, 0) - new Date(`${ramadan.start}T12:00:00`).getTime()) / 86_400_000))) : 0));
  // The buttons answer at once; the new content follows a moment later.
  const shownTab = useDeferredValue(tab);
  const shownWeek = useDeferredValue(week);
  const [recipes, setRecipes] = useState<RecipeRow[] | null>(null);
  const [flags, setFlags] = useState<RamadanFlags | null>(null);
  const [seed, setSeed] = useState<string | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  // Has the family answered allergies yet (a family profile exists)? Until then, no plan.
  const [answered, setAnswered] = useState<boolean | null>(null);

  useEffect(() => {
    loadRecipes()
      .then(setRecipes)
      .catch((e: Error) => setProblem(e.message));
    // Read-only database function (recipe_enrichment itself is admin-only).
    loadRamadanFlags(supabase)
      .then(setFlags)
      .catch((e: Error) => setProblem(e.message || tr('Please try again.')));
    supabase
      .from('meal_preferences')
      .select('id')
      .maybeSingle()
      .then(
        ({ data }) => setAnswered(!!data),
        () => setAnswered(false)
      );
    supabase.auth
      .getUser()
      .then(({ data }) => setSeed(data.user?.id ?? 'family'))
      .catch(() => setSeed('family'));
    loadRamadanShare(supabase)
      .then(setShare)
      .catch(() => setShare(null));
  }, []);

  // Answers: the saved ones, or a start from the family's usual cuisines and size.
  const settings: RamadanSettings = useMemo(
    () =>
      saved ?? {
        ...DEFAULT_RAMADAN,
        cuisines: Array.from(new Set(Object.values(k.prefs?.cuisinePreferences ?? {}).flat())),
        adults: k.household ? Math.max(1, k.household.people - k.household.children) : DEFAULT_RAMADAN.adults,
        children: 0,
        iftarAdults: k.household ? Math.max(1, k.household.people - k.household.children) : DEFAULT_RAMADAN.adults,
        iftarChildren: k.household?.children ?? 0,
      },
    [saved, k.prefs, k.household]
  );
  // Fajr and maghrib for every day, worked out once (not on every tap).
  const timesByDate = useMemo(() => {
    const m = new Map<string, ReturnType<typeof timesFor>['times'] | null>();
    for (const iso of dates) m.set(iso, prayer?.place ? timesFor(prayer, prayer.place, new Date(`${iso}T12:00:00`)).times : null);
    return m;
  }, [dates, prayer]);
  const swaps: RamadanSwaps = settings.swaps;
  // Everything but the chosen dishes: choosing one must answer at once.
  const answersKey = JSON.stringify({ ...settings, swaps: undefined });
  const family = useMemo(
    () => ramadanFamily(settings, k.prefs, share ?? null, dates, timesByDate),
    [k.prefs, answersKey, dates, timesByDate, share]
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
    save({ ...settings, swaps: updated }).catch((e: Error) => showAlert(tr('Could not save'), e.message));
  };

  // Today during Ramadan; before it starts, a look at day 1.
  const todayIso = isoOf(new Date());
  const todayIndex = Math.max(
    0,
    plan.findIndex((d) => d.date === todayIso)
  );
  const today = plan[todayIndex];
  const preview = !!today && today.date !== todayIso;
  const timesOn = (iso: string) => timesByDate.get(iso) ?? null;

  useEffect(() => {
    const ids = [today, plan[todayIndex + 1]].flatMap((d) => (d ? (['suhoor', ...IFTAR_COURSES] as RamadanSlot[]).map((x) => d[x]?.id) : [])).filter((x): x is string => !!x && !stages.has(x));
    if (!ids.length) return;
    (supabase.from as unknown as (t: string) => { select: (c: string) => { in: (k: string, v: string[]) => Promise<{ data: { recipe_id: string; stages: StoredStage[] | null }[] | null }> } })
      .call(supabase, 'recipe_stages')
      .select('recipe_id, stages')
      .in('recipe_id', ids)
      .then(({ data }) =>
        setStages((prev) => {
          const next = new Map(prev);
          for (const id of ids) next.set(id, data?.find((r) => r.recipe_id === id)?.stages ?? null);
          return next;
        })
      )
      .catch(() => {});
  }, [today, plan, todayIndex]); // eslint-disable-line react-hooks/exhaustive-deps

  const batches = useMemo(() => freezerBatches(plan, settings), [plan, settings]);
  const jobs: RamadanJob[] = useMemo(() => {
    if (!today) return [];
    const tomorrow = plan[todayIndex + 1] ?? null;
    const t = timesOn(today.date);
    const t2 = tomorrow ? timesOn(tomorrow.date) : null;
    return ramadanJobs(today, { maghrib: t ? hhmm(t.maghrib) : '18:00', fajrTomorrow: t2 ? hhmm(t2.fajr) : '05:30' }, stages, settings, locale().slice(0, 2), {
      tomorrow,
      tomorrowMaghrib: t2 ? hhmm(t2.maghrib) : t ? hhmm(t.maghrib) : '18:00',
      weekAhead: plan.slice(todayIndex + 1, todayIndex + 8),
      makeAhead: flags?.makeAhead,
      freezeMains: batches.get(today.date),
    });
  }, [today, plan, todayIndex, stages, settings, timesByDate, batches]); // eslint-disable-line react-hooks/exhaustive-deps

  // Phone reminders follow the plan as soon as it changes.
  useEffect(() => {
    if (!saved) return;
    refreshRamadanReminders({ settings: saved }).catch(() => {});
  }, [saved]);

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
    if (next) save({ ...settings, swaps: { ...swaps, [`${day}:${slot}`]: next.id } }).catch((e: Error) => showAlert(tr('Could not save'), e.message));
  };

  const makeWeek = (w: number) => {
    save({ ...settings, swaps: { ...swaps, [autoWeekKey(w)]: 'auto' } }).catch((e: Error) => showAlert(tr('Could not save'), e.message));
  };
  const emptyWeek = (w: number) => {
    save({ ...settings, swaps: clearWeek(swaps, w) }).catch((e: Error) => showAlert(tr('Could not save'), e.message));
  };
  const addRecipe = (day: number, category: keyof typeof SLOT_FOR, id: string) => {
    const slot = SLOT_FOR[category];
    const courses = slot === 'suhoor' || settings.courses.includes(slot) ? settings.courses : IFTAR_COURSES.filter((c) => c === slot || settings.courses.includes(c));
    save({ ...settings, courses, swaps: { ...swaps, [`${day}:${slot}`]: id } }).catch((e: Error) => showAlert(tr('Could not save'), e.message));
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
      use: () => save({ ...settings, swaps: { ...swaps, [`${today.day}:main`]: quick.id } }).catch((e: Error) => showAlert(tr('Could not save'), e.message)),
    };
  }, [today, recipes, flags, family, settings, swaps, save]);

  const addWeek = async (w: number) => {
    const days = weeks[w];
    if (!days?.length || !k.listId) return;
    setBusy(w);
    try {
      const needs = shoppingForPlan(ramadanDaysAsPlan(days, ramadanPortions(settings), suhoorPortions(settings), { days: daytime, portions: eaterPortions }), k.pantry, days[0]!.date, k.items);
      const added = await addShoppingItems(
        k.listId,
        needs.map((n) => ({ ...n, fromMealPlan: true })),
        k.items
      );
      await refreshShopping();
      showAlert(
        added ? tr('Updated {0} item{1}', [added, added === 1 ? '' : 's']) : tr('Nothing to add'),
        added ? tr('Amounts for the same food are added together. Find them in Shopping.') : tr('Your pantry and list already cover this week.')
      );
    } catch (e) {
      showAlert(tr('Could not update the list'), e instanceof Error ? e.message : tr('Please try again.'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable accessibilityRole="button" accessibilityLabel={tr('Back')} hitSlop={8} onPress={() => router.back()} style={styles.back}>
          <Icon name="back" size={22} />
        </Pressable>
        <T weight="extrabold" size={30} style={{ letterSpacing: -0.6 }} accessibilityRole="header">
          {tr('Our Ramadan day')}
        </T>
        {ramadan ? (
          <T size={14.5} color={colors.muted} style={{ lineHeight: 21 }}>
            {tr('Ramadan starts around {0}, depending on the moon sighting.', [dayLabel(ramadan.start)])}
          </T>
        ) : null}
        {!problem && (saved === undefined || !recipes || !flags || answered === null) ? <ActivityIndicator color={colors.walnut} style={{ paddingVertical: 30 }} /> : null}
        {problem && !saved ? (
          <T size={14} color={colors.brickText}>
            {problem}
          </T>
        ) : null}
        {saved !== undefined && recipes && flags && answered !== null && (editing || saved === null || !answered) ? (
          <RamadanSetupForm
            initial={settings}
            safety={{ allergies: k.prefs?.allergies ?? [], diets: k.prefs?.dietaryPreferences ?? [], answered }}
            cuisines={cuisineList}
            onCancel={saved ? () => setEditing(false) : undefined}
            onSave={async (next, safety) => {
              try {
                // Allergies and diets go to the one family profile, for Kitchen, Lunchbox and Guests too.
                const { error } = await supabase
                  .from('meal_preferences')
                  .upsert({ allergies: safety.allergies, dietary_preferences: safety.diets, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
                if (error) throw new Error(error.message);
                setAnswered(true);
                await k.refresh();
                // Following the family's plan: answers left as they were keep it shared.
                if (!(sharedPlan && JSON.stringify(next) === JSON.stringify(settings))) await save(next);
                setEditing(false);
                // Asks for permission once, when reminders are wanted.
                if (next.reminders) askForAlerts().then(() => refreshRamadanReminders({ settings: next })).catch(() => {});
              } catch (e) {
                showAlert(tr('Could not save'), e instanceof Error ? e.message : tr('Please try again.'));
              }
            }}
          />
        ) : saved ? (
          <View style={{ gap: 8 }}>
            {sharedPlan && (
              <T size={13} color={colors.muted}>
                {share?.sharedBy ? tr('This is your family’s plan, shared by {0}. Changing the settings makes a plan of your own.', [share.sharedBy]) : tr('This is your family’s plan. Changing the settings makes a plan of your own.')}
              </T>
            )}
            <RamadanSummary s={saved} onEdit={() => setEditing(true)} />
          </View>
        ) : null}
        {saved && answered ? (
          <>
            <Segmented
              options={[
                { key: 'today', label: 'My day' },
                { key: 'recipes', label: 'Recipes' },
                { key: 'plan', label: 'My week' },
                { key: 'shopping', label: 'Shopping' },
              ]}
              value={tab}
              onChange={setTab}
            />

            {problem ? (
              <T size={14} color={colors.brickText}>
                {problem}
              </T>
            ) : !ready ? (
              <View style={{ alignItems: 'center', gap: 8, paddingVertical: 30 }}>
                <ActivityIndicator color={colors.walnut} />
                <T size={14} color={colors.muted}>
                  {tr('Loading…')}
                </T>
              </View>
            ) : shownTab === 'today' && preview && today ? (
              // Before Ramadan there is no day to follow yet: a countdown, and what can be prepared now.
              <>
                <Card style={{ gap: 10 }}>
                  <T size={24} weight="extrabold">
                    {tr('Days until Ramadan: {0}', [daysUntil(today.date)])}
                  </T>
                  <T size={14} color={colors.muted}>
                    {tr('Around {0}, depending on the moon sighting. Your Ramadan day appears here from the first day.', [dayLabel(today.date)])}
                  </T>
                  <Button label={tr('Choose recipes')} onPress={() => setTab('recipes')} />
                  <Button label={tr('Plan my week')} variant="secondary" onPress={() => setTab('plan')} />
                </Card>
                {ramadan ? <FamilyQuranCard year={ramadan.year} day={today.day} started={false} /> : null}
                <RamadanShareCard />
              </>
            ) : shownTab === 'today' ? (
              <>
                {today ? (
                  <T size={14} color={colors.muted}>
                    {preview ? (prayer?.place?.label ? tr('Ramadan has not started yet. Here is day 1, {0}, in {1}:', [dayLabel(today.date), prayer?.place?.label]) : tr('Ramadan has not started yet. Here is day 1, {0}:', [dayLabel(today.date)])) : tr('Day {0} · {1}', [today.day, dayLabel(today.date)])}
                  </T>
                ) : null}
                {!prayer?.place ? (
                  <T size={13.5} color={colors.muted}>
                    {tr('Set your location in Prayer to time the jobs around fajr and maghrib.')}
                  </T>
                ) : null}
                {today && timesOn(today.date) ? (
                  <RamadanDayCard
                    jobs={jobs}
                    day={{ date: today.date, fajr: hhmm(timesOn(today.date)!.fajr), dhuhr: hhmm(timesOn(today.date)!.dhuhr), asr: hhmm(timesOn(today.date)!.asr), maghrib: hhmm(timesOn(today.date)!.maghrib), isha: hhmm(timesOn(today.date)!.isha) }}
                    ramadanDay={today.day}
                    ramadanYear={ramadan!.year}
                    started={!preview}
                    settings={settings}
                    portions={ramadanPortions(settings)}
                    quickMain={quickMain}
                    daytime={daytime[todayIndex]}
                    leftover={todayIndex > 0 ? (plan[todayIndex - 1]?.main ?? null) : null}
                  />
                ) : null}
                {today && ramadan ? <FamilyQuranCard year={ramadan.year} day={today.day} started={!preview} /> : null}
                {today && ramadan ? <EidCard year={ramadan.year} day={today.day} started={!preview} start={ramadan.start} /> : null}
                {today ? <RamadanDayEaters value={settings.dayEaters} onChange={(dayEaters) => save({ ...settings, dayEaters }).catch((e: Error) => showAlert(tr('Could not save'), e.message))} /> : null}
                {today ? <RamadanNightsCard dates={dates} today={today.date} started={!preview} /> : null}
                <RamadanShareCard />
              </>
            ) : shownTab === 'plan' ? (
              <>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                  {weeks.map((_, i) => (
                    <Chip key={i} label={tr('Week {0}', [i + 1])} selected={week === i} onPress={() => setWeek(i)} />
                  ))}
                </ScrollView>
                {!prayer?.place ? (
                  <T size={13.5} color={colors.muted}>
                    {tr('Set your location in Prayer to see fajr and maghrib for each day.')}
                  </T>
                ) : null}
                {weekFilled(shownWeek) ? (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    <Button label={tr('Clear this week')} variant="secondary" onPress={() => emptyWeek(shownWeek)} style={{ height: 42 }} />
                    {!swaps[autoWeekKey(shownWeek)] ? <Button label={tr('Fill the rest for me')} variant="secondary" onPress={() => makeWeek(shownWeek)} style={{ height: 42 }} /> : null}
                  </View>
                ) : (
                  <Card style={{ gap: 10 }}>
                    <T size={15.5} weight="extrabold">
                      {tr('Nothing chosen for this week yet')}
                    </T>
                    <Button label={tr('Choose recipes')} onPress={() => setTab('recipes')} />
                    <Button label={tr('Make this week for me')} variant="secondary" onPress={() => makeWeek(shownWeek)} />
                  </Card>
                )}
                {(weekFilled(shownWeek) ? (weeks[shownWeek] ?? []) : []).map((d) => {
                  const t = timesOn(d.date);
                  return (
                    <Card key={d.date} style={{ gap: 2 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 4 }}>
                        <T size={15.5} weight="extrabold">
                          {tr('Day {0}', [d.day])}{' '}
                          <T size={14} color={colors.muted}>
                            · {dayLabel(d.date)}
                          </T>
                        </T>
                        {t ? (
                          <T size={12} color={colors.muted}>
                            {tr('Fajr {0} · Maghrib {1}', [formatTime(t.fajr), formatTime(t.maghrib)])}
                          </T>
                        ) : null}
                      </View>
                      {eaterPortions > 0
                        ? (['breakfast', 'lunch'] as DaytimeSlot[]).map((key) => {
                            const r = daytime[d.day - 1]?.[key];
                            if (!r) return null;
                            const label = key === 'breakfast' ? tr('Morning meal') : tr('Lunch');
                            return (
                              <View key={key} style={[styles.row, styles.line]}>
                                <Pressable accessibilityRole="button" onPress={() => router.push(`/recipe/${r.id}?portions=${eaterPortions}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                                  <Photo uri={r.image_path} size={50} radius={12} />
                                  <View style={{ flex: 1 }}>
                                    <T size={12.5} color={colors.muted}>
                                      {label} · {tr('{0} min', [minutesOf(r)])}
                                    </T>
                                    <T size={15} weight="semibold" numberOfLines={1}>
                                      {tr(r.name)}
                                    </T>
                                  </View>
                                </Pressable>
                                <Pressable accessibilityRole="button" accessibilityLabel={tr('Swap {0}', [label])} hitSlop={8} onPress={() => swapDaytime(d.day, key)} style={{ padding: 6 }}>
                                  <Icon name="swap" size={20} color={colors.muted} />
                                </Pressable>
                              </View>
                            );
                          })
                        : null}
                      {RAMADAN_SLOTS.map(({ key, label }, i) => {
                        const r = d[key];
                        if (!r) return null;
                        return (
                          <View key={key} style={[styles.row, i < RAMADAN_SLOTS.length - 1 && styles.line]}>
                            <Pressable accessibilityRole="button" onPress={() => router.push(`/recipe/${r.id}?portions=${key === 'suhoor' ? suhoorPortions(settings) : ramadanPortions(settings)}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                              <Photo uri={r.image_path} size={50} radius={12} />
                              <View style={{ flex: 1 }}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                                  <SetupGlyph icon={COURSE_ICON[key]} size={13} color={colors.muted} />
                                  <T size={12.5} color={colors.muted}>
                                    {tr(label)} · {d.again[key] ? tr('made yesterday') : tr('{0} min', [minutesOf(r)])}
                                  </T>
                                </View>
                                <T size={15} weight="semibold" numberOfLines={1}>
                                  {tr(r.name)}
                                </T>
                              </View>
                            </Pressable>
                            <Pressable accessibilityRole="button" accessibilityLabel={tr('Swap {0}', [tr(label)])} hitSlop={8} onPress={() => swap(d.day, key)} style={{ padding: 6 }}>
                              <Icon name="swap" size={20} color={colors.muted} />
                            </Pressable>
                          </View>
                        );
                      })}
                    </Card>
                  );
                })}
              </>
            ) : shownTab === 'recipes' ? (
              recipes && flags ? (
                <RamadanRecipes recipes={recipes} flags={flags} family={family} pantry={k.pantry as unknown as PantryLike[]} week={week} weeks={weeks} onWeek={setWeek} onAdd={addRecipe} />
              ) : null
            ) : (
              <>
                <PantryReminder count={k.pantry.length} paid={k.paid} />
                <T size={14} color={colors.muted} style={{ lineHeight: 20 }}>
                  {tr('Add what a week needs to your shopping list. Your pantry is counted first.')}
                </T>
                {weeks.map((w, i) => !weekFilled(i) ? null : (
                  <Card key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View style={{ flex: 1 }}>
                      <T size={15.5} weight="extrabold">
                        {tr('Week {0}', [i + 1])}
                      </T>
                      <T size={12.5} color={colors.muted}>
                        {dayLabel(w[0]!.date)} – {dayLabel(w[w.length - 1]!.date)}
                      </T>
                    </View>
                    <Button label={tr('Add to Shopping')} variant="secondary" onPress={() => addWeek(i)} busy={busy === i} style={{ height: 42 }} />
                  </Card>
                ))}
                <Pressable accessibilityRole="button" onPress={() => router.push('/ramadan-shopping')} style={styles.linkCard}>
                  <View style={{ flex: 1 }}>
                    <T weight="bold" size={15.5}>
                      {tr('Ramadan shopping')}
                    </T>
                    <T size={13} color={colors.muted}>
                      {tr('Dates, drinks, Quran, prayer mats, decorations and Eid gifts')}
                    </T>
                  </View>
                  <T size={20} weight="bold" color={colors.muted}>
                    ›
                  </T>
                </Pressable>
              </>
            )}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.linen },
  content: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 40, gap: 14 },
  back: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8 },
  line: { borderBottomWidth: 1, borderBottomColor: colors.line },
  recipe: { width: 160, gap: 6 },
  linkCard: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 18, padding: 14 },
});
