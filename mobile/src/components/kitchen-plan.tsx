import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/art';
import { Photo } from '@/components/kitchen-ui';
import { LittlePlatesHint } from '@/components/little-plates-section';
import { Button, Card, T } from '@/components/ui';
import {
  AI_PLANS_PER_MONTH,
  AIPlanError,
  addShoppingItems,
  aiSwapMeal,
  isLibraryRecipe,
  buildAIPlan,
  buildLibraryPlan,
  formatDateISO,
  getStartOfWeek,
  loadRecipes,
  mealImage,
  saveWeekPlan,
  useFreshMealPhotos,
  shoppingForPlan,
  type MockMeal,
} from '@/lib/kitchen';
import { patchKitchen, refreshShopping, useKitchen } from '@/lib/kitchen-store';
import { askForAlerts } from '@/lib/adhan-alerts';
import { scheduleWeeklyPlanReminder } from '@/lib/weekly-plan-alert';
import { getMealImage } from '@/shared/meal-images';
import { swapPlanMeal } from '@/shared/plan-core';
import { colors } from '@/theme';
import { showAlert } from '@/components/firdam-alert';
import { locale, tr } from '@/lib/i18n';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MEAL_ORDER = ['breakfast', 'lunch', 'dinner', 'snack'];
const TYPE_NAME: Record<string, string> = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snack' };
const typeLabel = (t: string) => tr(TYPE_NAME[t] ?? t).toUpperCase();

export function openMeal(meal: MockMeal, date: string, littlePlate = false) {
  // Library recipes open their recipe page; anything else opens from the plan itself.
  // With littlePlate the page opens on the little one's plate (Little Plates).
  const plate = littlePlate ? { plate: '1' } : {};
  if (UUID.test(meal.id) && isLibraryRecipe(meal.id)) router.push({ pathname: '/recipe/[id]', params: { id: meal.id, ...plate } });
  else router.push({ pathname: '/meal', params: { date, type: meal.type, ...plate } });
}

function weekDays(weekStart: Date) {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart);
    d.setDate(weekStart.getDate() + i);
    return d;
  });
}

export function PlanView() {
  const k = useKitchen();
  const today = formatDateISO(new Date());
  // This week, or next week (ready at the end of the week).
  const [offset, setOffset] = useState<0 | 1>(() => (new Date().getDay() === 0 && k.nextWeek ? 1 : 0));
  const weekStartDate = useMemo(() => {
    const d = getStartOfWeek();
    d.setDate(d.getDate() + offset * 7);
    return d;
  }, [offset]);
  const days = useMemo(() => weekDays(weekStartDate), [weekStartDate]);
  const [selected, setSelected] = useState(offset ? formatDateISO(weekStartDate) : today);
  const wk = offset ? k.nextWeek : k.week;
  // New AI dishes get their photo shortly after the plan is made.
  useFreshMealPhotos(wk?.plan.days.flatMap((d) => d.meals));
  const weekKey = offset ? 'nextWeek' : 'week';
  const switchWeek = (o: 0 | 1) => {
    setOffset(o);
    const d = getStartOfWeek();
    d.setDate(d.getDate() + o * 7);
    setSelected(o ? formatDateISO(d) : today);
  };
  const [busy, setBusy] = useState<'ai' | 'library' | 'shop' | null>(null);
  const [swapping, setSwapping] = useState<string | null>(null);

  const plan = wk?.plan ?? null;
  const day = plan?.days.find((d) => d.date === selected) ?? null;
  const portions = k.household?.portions ?? 2;

  // Replace one meal: from the recipe library (unlimited) or by the AI chef
  // (its own monthly allowance, separate from whole AI plans).
  const swapFrom = async (m: MockMeal, source: 'library' | 'ai') => {
    if (!wk || !k.prefs || swapping) return;
    setSwapping(`${selected}-${m.type}`);
    try {
      const portions = k.household?.portions ?? 2;
      let next = wk.plan;
      let note: string | null = null;
      if (source === 'library') {
        const res = swapPlanMeal(wk.plan, selected, m.type, await loadRecipes(), k.prefs, portions);
        if (!res) {
          const cuisine = (k.prefs.cuisinePreferences?.[m.type] ?? []).join(' or ');
          showAlert(cuisine ? tr('No other {0} {1} fits yet', [cuisine, tr(m.type)]) : tr('No other dish fits yet'), tr('Try another cuisine for this meal in “Change meals, diets, cuisines”.'));
          return;
        }
        next = res.plan;
        note = res.note;
      } else {
        const avoid = wk.plan.days.flatMap((d) => d.meals.map((x) => x.name));
        const meal = await aiSwapMeal(k.prefs, portions, m.type, avoid);
        if (!meal.image) meal.image = getMealImage(meal.name, m.type);
        next = {
          ...wk.plan,
          days: wk.plan.days.map((d) => (d.date !== selected ? d : { ...d, meals: d.meals.map((x) => (x.type === m.type ? meal : x)) })),
        };
      }
      const id = await saveWeekPlan(next, k.prefs, wk.id);
      patchKitchen({ [weekKey]: { id, plan: next } });
      if (note) showAlert(tr('Swapped'), note);
    } catch (e) {
      showAlert(tr('Could not swap this meal'), e instanceof Error ? e.message : tr('Please try again.'));
    } finally {
      setSwapping(null);
    }
  };
  const swap = (m: MockMeal) => swapFrom(m, 'library');

  const generate = async (useAI: boolean) => {
    if (!k.prefs) return;
    const run = async () => {
      setBusy(useAI ? 'ai' : 'library');
      const weekStart = formatDateISO(weekStartDate);
      // Free plan: one cuisine per meal (the first chosen).
      const cuisines = k.paid
        ? k.prefs!.cuisinePreferences
        : Object.fromEntries(Object.entries(k.prefs!.cuisinePreferences ?? {}).map(([t, list]) => [t, list.slice(0, 1)]));
      const prefs = { ...k.prefs!, cuisinePreferences: cuisines, planningDuration: 7 };
      try {
        let next;
        if (useAI) {
          try {
            next = await buildAIPlan(prefs, portions, k.pantry, weekStart);
            patchKitchen({ aiUsed: k.aiUsed + 1 });
          } catch (e) {
            const used = e instanceof AIPlanError && (e.status === 402 || e.status === 429);
            showAlert(
              used ? tr('No AI plans left this month') : tr('The AI chef is busy'),
              used ? tr('Here is a plan from the recipe library instead — those are always unlimited.') : tr('Here is a plan from the recipe library instead.')
            );
            if (used) patchKitchen({ aiUsed: k.paid ? AI_PLANS_PER_MONTH.paid : AI_PLANS_PER_MONTH.free });
            next = await buildLibraryPlan(prefs, portions, k.pantry, weekStart);
          }
        } else {
          next = await buildLibraryPlan(prefs, portions, k.pantry, weekStart);
        }
        const id = await saveWeekPlan(next, prefs, wk?.id ?? null);
        patchKitchen({ [weekKey]: { id, plan: next } });
        showAlert(tr('Your new plan is ready'), tr('Tap any day to see its meals. Use “Swap” on a meal to change just that one. Each Sunday Firdam prepares next week’s plan and lets you know.'));
        askForAlerts()
          .then((ok) => {
            if (ok) return scheduleWeeklyPlanReminder();
          })
          .catch(() => {});
      } catch (e) {
        showAlert(tr('Could not plan your week'), e instanceof Error ? e.message : tr('Please try again.'));
      } finally {
        setBusy(null);
      }
    };
    if (wk) {
      showAlert(offset ? tr('Replace next week’s plan?') : tr('Replace this week’s plan?'), tr('Your family will see the new plan on the website and in the app.'), [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Replace', style: 'destructive', onPress: run },
      ]);
    } else run();
  };

  const shopForWeek = async () => {
    if (!plan || !k.listId) return;
    setBusy('shop');
    try {
      const needs = shoppingForPlan(plan, k.pantry, offset ? formatDateISO(weekStartDate) : today, k.items);
      const added = await addShoppingItems(k.listId, needs.map((n) => ({ ...n, fromMealPlan: true })), k.items);
      await refreshShopping();
      showAlert(added ? tr('Updated {0} item{1}', [added, added === 1 ? '' : 's']) : tr('Nothing to add'), added ? tr('Amounts for the same food are added together. Find them in Shopping.') : tr('Your pantry and list already cover the rest of this week.'));
    } catch (e) {
      showAlert(tr('Could not update the list'), e instanceof Error ? e.message : tr('Please try again.'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={{ gap: 14 }}>
      <View style={styles.weekRow}>
        <Pressable accessibilityRole="button" accessibilityState={{ selected: offset === 0 }} onPress={() => switchWeek(0)} hitSlop={8}>
          <T weight={offset === 0 ? 'extrabold' : 'semibold'} size={16} color={offset === 0 ? colors.espresso : colors.muted}>
            {tr('This week')}
          </T>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityState={{ selected: offset === 1 }} onPress={() => switchWeek(1)} hitSlop={8}>
          <T weight={offset === 1 ? 'extrabold' : 'semibold'} size={16} color={offset === 1 ? colors.espresso : colors.muted}>
            {tr('Next week')}
          </T>
        </Pressable>
        <View style={{ flex: 1 }} />
        <Pressable accessibilityRole="button" accessibilityLabel={tr('Meals, diets, cuisines')} hitSlop={10} onPress={() => router.push('/meal-preferences')} style={styles.iconBtn}>
          <Icon name="adjust" size={20} color={colors.espresso} />
        </Pressable>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {days.map((d) => {
          const iso = formatDateISO(d);
          const on = iso === selected;
          const has = !!plan?.days.find((x) => x.date === iso)?.meals.length;
          return (
            <Pressable key={iso} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => setSelected(iso)} style={[styles.day, on && styles.dayOn]}>
              <T size={11} weight="semibold" color={on ? colors.linen : colors.muted}>
                {d.toLocaleDateString(locale(), { weekday: 'short' })}
              </T>
              <T size={17} weight="extrabold" color={on ? colors.linen : colors.espresso}>
                {d.getDate()}
              </T>
              <View style={[styles.dot, { backgroundColor: has ? (on ? colors.gold : colors.walnut) : 'transparent' }]} />
            </Pressable>
          );
        })}
      </ScrollView>

      {offset === 1 && !k.paid ? (
        <Card>
          <T size={14.5} color={colors.walnut} weight="semibold">
            {tr('Planning next week is part of Firdam Family. The free plan plans this week.')}
          </T>
        </Card>
      ) : day?.meals.length ? (
        <View style={{ gap: 8 }}>
          {[...day.meals].sort((a, b) => MEAL_ORDER.indexOf(a.type) - MEAL_ORDER.indexOf(b.type)).map((m) => {
            const busyHere = swapping === `${selected}-${m.type}`;
            if (m.needsAI) {
              return (
                <Pressable key={`${m.type}-${m.id}`} accessibilityRole="button" onPress={() => swapFrom(m, 'library')} style={styles.meal}>
                  <View style={styles.emptyPhoto} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <T size={12.5} color={colors.muted}>{typeLabel(m.type)}</T>
                    <T size={15} weight="bold">{busyHere ? '…' : tr('Choose a dish')}</T>
                  </View>
                </Pressable>
              );
            }
            return (
              <Pressable key={`${m.type}-${m.id}`} accessibilityRole="button" onPress={() => openMeal(m, selected)} style={styles.meal}>
                <Photo uri={mealImage(m)} size={52} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T size={12.5} color={colors.muted}>
                    {tr('{0} · {1} min', [typeLabel(m.type), m.prepTime + m.cookTime])}
                  </T>
                  <T size={15} weight="bold" numberOfLines={1}>
                    {tr(m.name)}
                  </T>
                  <LittlePlatesHint ingredients={m.ingredients.map((i) => i.name)} onPress={() => openMeal(m, selected, true)} />
                </View>
                <Pressable accessibilityRole="button" accessibilityLabel={tr('Swap {0}', [typeLabel(m.type)])} hitSlop={10} onPress={() => swap(m)} style={styles.iconBtn}>
                  {busyHere ? <T size={14} color={colors.muted}>…</T> : <Icon name="swap" size={20} color={colors.walnut} />}
                </Pressable>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <Card>
          <T size={14.5} color={colors.muted}>
            {plan ? tr('No meals planned for this day.') : tr('No plan for this week yet. Let Firdam plan it for you.')}
          </T>
        </Card>
      )}

      {offset === 1 && !k.paid ? null : (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Button label={plan ? tr('Plan again') : tr('Plan my week')} onPress={() => generate(false)} busy={busy === 'library'} disabled={!!busy} />
          </View>
          {plan ? (
            <View style={{ flex: 1 }}>
              <Button label={tr('Shopping list')} variant="secondary" onPress={shopForWeek} busy={busy === 'shop'} />
            </View>
          ) : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  day: { width: 48, paddingVertical: 8, borderRadius: 14, alignItems: 'center', gap: 2 },
  dayOn: { backgroundColor: colors.walnut },
  needsAI: { borderStyle: 'dashed', borderColor: colors.sand, backgroundColor: colors.tint },
  emptyPhoto: { width: 52, height: 52, borderRadius: 14, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  create: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 14, backgroundColor: colors.walnut },
  swap: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12, borderWidth: 1, borderColor: colors.line },
  dot: { width: 5, height: 5, borderRadius: 3, marginTop: 2 },
  meal: { flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 18, padding: 8 },
  weekRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  iconBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  filters: { gap: 8, backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 12 },
  planCard: { backgroundColor: colors.tint, borderRadius: 24, padding: 18, overflow: 'hidden' },
  planStar: { position: 'absolute', right: -40, bottom: -50, opacity: 0.6 },
});
