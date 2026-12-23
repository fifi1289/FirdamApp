import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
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
  RAMADAN_SLOTS,
  buildRamadanPlan,
  ramadanDates,
  ramadanDaysAsPlan,
  ramadanFlags,
  ramadanPool,
  ramadanStartFor,
  ramadanSwap,
  ramadanWeeks,
  type RamadanFlags,
  type RamadanSlot,
  type RamadanSwaps,
} from '@/shared/ramadan-plan';
import { colors } from '@/theme';

type Tab = 'plan' | 'recipes' | 'shopping';
const swapsKey = (year: number) => `firdam.ramadan.swaps.${year}`;
const dayLabel = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString(locale(), { weekday: 'short', day: 'numeric', month: 'short' });

/** Iftar and suhoor for the whole of Ramadan, laid out like Kitchen: the plan, the recipes, and shopping. */
export default function RamadanMeals() {
  const k = useKitchen();
  const { settings } = usePrayerSettings();
  // Worked out once: a new object on every redraw made the whole month replan on each tap.
  const ramadan = useMemo(() => ramadanStartFor(), []);
  const dates = useMemo(() => (ramadan ? ramadanDates(ramadan.start) : []), [ramadan]);

  const [tab, setTab] = useState<Tab>('plan');
  const [week, setWeek] = useState(0);
  const [recipes, setRecipes] = useState<RecipeRow[] | null>(null);
  const [flags, setFlags] = useState<RamadanFlags | null>(null);
  const [seed, setSeed] = useState<string | null>(null);
  const [swaps, setSwaps] = useState<RamadanSwaps>({});
  const [busy, setBusy] = useState<number | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    loadRecipes()
      .then(setRecipes)
      .catch((e: Error) => setProblem(e.message));
    // Read-only database function (recipe_enrichment itself is admin-only).
    const rpc = supabase.rpc as unknown as (fn: string) => Promise<{ data: unknown; error: { message: string } | null }>;
    rpc
      .call(supabase, 'ramadan_recipe_flags')
      .then(({ data, error }) => (error ? setProblem(error.message) : setFlags(ramadanFlags((data ?? []) as Parameters<typeof ramadanFlags>[0]))))
      .catch(() => setProblem(tr('Please try again.')));
    supabase.auth
      .getUser()
      .then(({ data }) => setSeed(data.user?.id ?? 'family'))
      .catch(() => setSeed('family'));
  }, []);

  useEffect(() => {
    if (!ramadan) return;
    AsyncStorage.getItem(swapsKey(ramadan.year))
      .then((v) => setSwaps(v ? JSON.parse(v) : {}))
      .catch(() => {});
  }, [ramadan?.year]); // eslint-disable-line react-hooks/exhaustive-deps

  const family = useMemo(
    () => ({
      allergies: k.prefs?.allergies ?? [],
      diets: k.prefs?.dietaryPreferences ?? [],
      cuisines: Array.from(new Set(Object.values(k.prefs?.cuisinePreferences ?? {}).flat())),
      dislikes: k.prefs?.dislikes ?? [],
    }),
    [k.prefs]
  );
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
    AsyncStorage.setItem(swapsKey(ramadan.year), JSON.stringify(updated)).catch(() => {});
  };

  const addWeek = async (w: number) => {
    const days = weeks[w];
    if (!days?.length || !k.listId) return;
    setBusy(w);
    try {
      const needs = shoppingForPlan(ramadanDaysAsPlan(days, k.household?.portions ?? 2), k.pantry, days[0]!.date, k.items);
      const added = await addShoppingItems(k.listId, needs.map((n) => ({ ...n, fromMealPlan: true })), k.items);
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
          {tr('Iftar and suhoor')}
        </T>
        {ramadan ? (
          <T size={14.5} color={colors.muted} style={{ lineHeight: 21 }}>
            {tr('Ramadan starts around {0}, depending on the moon sighting.', [dayLabel(ramadan.start)])}
          </T>
        ) : null}
        <Segmented
          options={[
            { key: 'plan', label: 'Plan' },
            { key: 'recipes', label: 'Recipes' },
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
              {tr('Planning your month…')}
            </T>
          </View>
        ) : tab === 'plan' ? (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {weeks.map((_, i) => (
                <Chip key={i} label={tr('Week {0}', [i + 1])} selected={week === i} onPress={() => setWeek(i)} />
              ))}
            </ScrollView>
            {!settings?.place ? (
              <T size={13.5} color={colors.muted}>
                {tr('Set your location in Prayer to see fajr and maghrib for each day.')}
              </T>
            ) : null}
            {(weeks[week] ?? []).map((d) => {
              const t = settings?.place ? timesFor(settings, settings.place, new Date(`${d.date}T12:00:00`)).times : null;
              return (
                <Card key={d.date} style={{ gap: 2 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 4 }}>
                    <T size={15.5} weight="extrabold">
                      {tr('Day {0}', [d.day])} <T size={14} color={colors.muted}>· {dayLabel(d.date)}</T>
                    </T>
                    {t ? (
                      <T size={12} color={colors.muted}>
                        {tr('Fajr {0} · Maghrib {1}', [formatTime(t.fajr), formatTime(t.maghrib)])}
                      </T>
                    ) : null}
                  </View>
                  {RAMADAN_SLOTS.map(({ key, label }, i) => {
                    const r = d[key];
                    if (!r) return null;
                    return (
                      <View key={key} style={[styles.row, i < RAMADAN_SLOTS.length - 1 && styles.line]}>
                        <Pressable accessibilityRole="button" onPress={() => router.push(`/recipe/${r.id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                          <Photo uri={r.image_path} size={50} radius={12} />
                          <View style={{ flex: 1 }}>
                            <T size={12.5} color={colors.muted}>
                              {tr(label)} · {tr('{0} min', [minutesOf(r)])}
                            </T>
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
        ) : tab === 'recipes' ? (
          pools &&
          (['suhoor', 'iftar', 'starter'] as RamadanSlot[]).map((slot) => (
            <View key={slot} style={{ gap: 8 }}>
              <T size={17} weight="extrabold">
                {tr({ suhoor: 'For suhoor', iftar: 'For iftar', starter: 'Soups and starters' }[slot])}{' '}
                <T size={14} color={colors.muted}>
                  ({pools[slot].length})
                </T>
              </T>
              {/* Only the photos on screen are loaded, so the tab opens at once. */}
              <FlatList
                horizontal
                data={pools[slot].slice(0, 20)}
                keyExtractor={(r) => r.id}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 10 }}
                initialNumToRender={3}
                maxToRenderPerBatch={3}
                windowSize={3}
                renderItem={({ item: r }) => (
                  <Pressable accessibilityRole="button" onPress={() => router.push(`/recipe/${r.id}`)} style={styles.recipe}>
                    <Photo uri={r.image_path} height={110} radius={14} />
                    <T size={14} weight="semibold" numberOfLines={2}>
                      {tr(r.name)}
                    </T>
                    <T size={12} color={colors.muted}>
                      {r.cuisine?.name ? `${tr(r.cuisine.name)} · ` : ''}
                      {tr('{0} min', [minutesOf(r)])}
                    </T>
                  </Pressable>
                )}
              />
            </View>
          ))
        ) : (
          <>
            <T size={14} color={colors.muted} style={{ lineHeight: 20 }}>
              {tr('Add what each week of your plan needs to your shopping list. Your pantry is counted first.')}
            </T>
            {weeks.map((w, i) => (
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
