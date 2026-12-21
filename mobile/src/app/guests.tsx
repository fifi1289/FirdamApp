import { sameFood } from '@/shared/kitchen-items';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Photo } from '@/components/kitchen-ui';
import { Button, T } from '@/components/ui';
import { showAlert } from '@/components/firdam-alert';
import { getLang, isRTL, tr } from '@/lib/i18n';
import { addShoppingItems, fitsDiets, isSafeFor, loadRecipes, recipeImage, recipeNeeds, totalMinutes, type RecipeRow } from '@/lib/kitchen';
import { refreshShopping, useKitchen } from '@/lib/kitchen-store';
import { supabase } from '@/lib/supabase';
import { refreshKitchenReminders } from '@/lib/today';
import type { StoredStage } from '@/shared/day-plan';
import {
  COURSES,
  COURSE_LABEL,
  EMPTY_GUESTS,
  brunchPreset,
  cuisinesForCourse,
  GUEST_NEEDS,
  OCCASIONS,
  defaultCourses,
  guestPlan,
  guestPortions,
  isLate,
  pickMenu,
  type Course,
  type GuestEvent,
  type GuestNeed,
  type MenuCandidate,
  type MenuDish,
  type Occasion,
} from '@/shared/guests-core';
import { checkNeeds, Ledger } from '@/shared/pantry-engine';
import { ALLERGY_CHOICES, CUISINE_CHOICES, formatTime, shiftTime, type Choice } from '@/shared/setup-core';
import { colors, radius } from '@/theme';

type Step = 'list' | 'when' | 'who' | 'menu' | 'plan';
const STEPS: Step[] = ['when', 'who', 'menu', 'plan'];
type Saved = { id: string; event: GuestEvent; menu: MenuDish[] };

const pad = (n: number) => String(n).padStart(2, '0');
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const locale = (lang: string) => (lang === 'ar' ? 'ar' : lang === 'fr' ? 'fr-CA' : 'en-CA');
function longDay(date: string, lang: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(locale(lang), { weekday: 'long', day: 'numeric', month: 'long' });
}
function fromRow(r: any): Saved {
  return {
    id: r.id,
    event: { date: r.event_date, time: String(r.arrive_at).slice(0, 5), occasions: r.occasions ?? [], adults: r.adults, children: r.children, allergies: r.allergies ?? [], needs: r.needs ?? [], courses: r.courses ?? [], cuisines: r.cuisines ?? [] },
    menu: (r.menu ?? []) as MenuDish[],
  };
}

/** Guests: when, who, which courses, then a menu and a plan counted back from the arrival. Same as firdam.com/dashboard/kitchen/guests. */
export default function GuestsScreen() {
  const k = useKitchen();
  const params = useLocalSearchParams<{ brunch?: string }>();
  const lang = getLang();
  const [step, setStep] = useState<Step>('list');
  const [saved, setSaved] = useState<Saved[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [e, setE] = useState<GuestEvent>({ ...EMPTY_GUESTS });
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [recipes, setRecipes] = useState<RecipeRow[] | null>(null);
  const [rounds, setRounds] = useState<Partial<Record<Course, number>>>({});
  const [menu, setMenu] = useState<MenuDish[] | null>(null);
  const [stages, setStages] = useState<Record<string, StoredStage[]>>({});
  const [busy, setBusy] = useState(false);
  const [changing, setChanging] = useState<Course | null>(null);

  const load = () =>
    supabase
      .from('guest_events')
      .select('*')
      .gte('event_date', iso(new Date()))
      .order('event_date')
      .then(({ data }) => setSaved((data ?? []).map(fromRow)));

  useEffect(() => {
    load();
    loadRecipes().then(setRecipes).catch(() => setRecipes([]));
  }, []);

  const familyAllergies = k.prefs?.allergies ?? [];
  const usual = useMemo(() => [...new Set(Object.values(k.prefs?.cuisinePreferences ?? {}).flat())], [k.prefs]);
  const allergies = useMemo(() => [...new Set([...familyAllergies, ...e.allergies])], [familyAllergies, e.allergies]);
  const byId = useMemo(() => new Map((recipes ?? []).map((r) => [r.id, r])), [recipes]);

  const candidates: MenuCandidate[] = useMemo(
    () =>
      (recipes ?? [])
        .filter((r) => r.recipe_ingredients.length > 0 && isSafeFor(r, allergies))
        .map((r) => ({
          key: r.id,
          name: r.name,
          mealType: r.meal_type?.name ?? null,
          cuisine: r.cuisine?.name ?? null,
          tags: (r.recipe_tags ?? []).map((t) => t.tag?.name ?? '').filter(Boolean),
          ingredients: r.recipe_ingredients.map((x) => x.ingredient?.name ?? '').filter(Boolean),
          minutes: totalMinutes(r),
          vegetarian: fitsDiets(r, ['Vegetarian']),
          lowSugar: fitsDiets(r, ['Low-sugar']),
        })),
    [recipes, allergies],
  );

  useEffect(() => {
    if (step !== 'plan' || openId || !candidates.length) return;
    setMenu(pickMenu(candidates, e, usual, rounds));
  }, [step, openId, candidates, e, usual, rounds]);

  const idKey = [...new Set((menu ?? []).map((m) => m.key.replace(/^c-/, '')))].sort().join(',');
  useEffect(() => {
    if (!idKey) return;
    supabase
      .from('recipe_stages')
      .select('recipe_id, stages')
      .in('recipe_id', idKey.split(','))
      .then(({ data }) => setStages(Object.fromEntries((data ?? []).map((r: any) => [r.recipe_id, r.stages]))));
  }, [idKey]);

  // Saved menus from the website use "c-<id>" keys.
  const recipeOf = (key: string) => byId.get(key.replace(/^c-/, ''));

  const shortfalls = useMemo(() => {
    if (!menu) return [];
    const ledger = new Ledger(k.pantry);
    const portions = guestPortions(e);
    const out: { name: string; quantity: number | null; unit: string }[] = [];
    for (const m of menu) {
      const r = recipeOf(m.key);
      if (!r) continue;
      const check = checkNeeds(recipeNeeds(r), k.pantry, { factor: portions / (r.servings || portions), ledger, commit: true });
      for (const l of check.lines) if (l.shortfall) out.push(l.shortfall);
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menu, k.pantry, e, byId]);

  const plan = useMemo(() => {
    if (!menu || !e.date) return [];
    return guestPlan(
      e,
      menu.map((m) => {
        const r = recipeOf(m.key);
        return { ...m, stages: stages[m.key.replace(/^c-/, '')] ?? null, minutes: r ? totalMinutes(r) : 60 };
      }),
      lang,
      new Date(),
      shortfalls.length,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menu, e, stages, byId, lang, shortfalls.length]);

  // Always from the latest answers, so a tap never brings back an older version.
  const set = (patch: Partial<GuestEvent> | ((cur: GuestEvent) => Partial<GuestEvent>)) =>
    setE((cur) => ({ ...cur, ...(typeof patch === 'function' ? patch(cur) : patch) }));
  const toggle = <V extends string>(list: V[], key: V) => (list.includes(key) ? list.filter((x) => x !== key) : [...list, key]);

  const toAddCount = shortfalls.filter((x) => !k.items.some((i) => !i.checked && sameFood(i.name, x.name))).length;

  const toShopping = async () => {
    if (!k.listId || !shortfalls.length) return 0;
    const fresh = shortfalls.filter((x) => !k.items.some((i) => !i.checked && sameFood(i.name, x.name)));
    if (!fresh.length) return 0;
    const n = await addShoppingItems(k.listId, fresh, k.items);
    await refreshShopping();
    return n;
  };

  const save = async () => {
    if (!menu) return;
    setBusy(true);
    const row = { event_date: e.date, arrive_at: e.time, occasions: e.occasions, adults: e.adults, children: e.children, allergies: e.allergies, needs: e.needs, courses: e.courses, cuisines: e.cuisines, menu, steps: plan, updated_at: new Date().toISOString() };
    // Saved with "c-" keys, like the website.
    const res = await supabase
      .from('guest_events')
      .insert({ ...row, menu: menu.map((m) => ({ ...m, key: m.key.startsWith('c-') ? m.key : `c-${m.key}` })) })
      .select('id')
      .single();
    if (res.error) {
      setBusy(false);
      showAlert(tr('Couldn’t save. Check your connection and try again.'));
      return;
    }
    setOpenId(res.data.id);
    refreshKitchenReminders().catch(() => {});
    let added = 0;
    try {
      added = await toShopping();
    } catch {
      showAlert(tr('Could not add to your shopping list'));
    }
    setBusy(false);
    showAlert(added ? tr('Saved. Added {0} item{1} to Shopping', [added, added === 1 ? '' : 's']) : tr('Saved'));
    load();
  };

  const setCuisineFor = (course: Course, cuisine: string | null) => {
    set((cur) => {
      const courseCuisines = { ...(cur.courseCuisines ?? {}) };
      if (cuisine) courseCuisines[course] = cuisine;
      else delete courseCuisines[course];
      return { courseCuisines };
    });
    setRounds((r) => ({ ...r, [course]: 0 }));
    setChanging(null);
  };

  const start = () => {
    setE({ ...EMPTY_GUESTS });
    setOpenId(null);
    setMenu(null);
    setRounds({});
    setStep('when');
  };
  const startBrunch = () => {
    const children = k.household?.children ?? 0;
    setE(brunchPreset({ adults: Math.max(1, (k.household?.people ?? 2) - children), children }));
    setOpenId(null);
    setMenu(null);
    setRounds({});
    setStep('when');
  };
  // Opened from "Weekend brunch" on the kitchen screen.
  const brunchDone = useRef(false);
  useEffect(() => {
    if (params.brunch !== '1' || brunchDone.current) return;
    brunchDone.current = true;
    startBrunch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.brunch]);
  const open = (s: Saved) => {
    setE(s.event);
    setMenu(s.menu);
    setOpenId(s.id);
    setStep('plan');
  };
  const remove = async () => {
    if (!openId) return;
    await supabase.from('guest_events').delete().eq('id', openId);
    setOpenId(null);
    setStep('list');
    load();
  };

  const i = STEPS.indexOf(step);
  const back = () => (step === 'list' ? (router.canGoBack() ? router.back() : router.replace('/')) : i <= 0 || openId ? setStep('list') : setStep(STEPS[i - 1]));

  const titles: Record<Step, [string, string]> = {
    list: ['Guests', 'A menu everyone can eat, and a plan counted back from when they arrive.'],
    when: ['When are your guests coming?', 'Any day, any time. We’ll plan back from it.'],
    who: ['Who is coming?', 'So every guest has something safe to eat.'],
    menu: ['What do you want to serve?', 'Pick the courses. We’ll suggest one dish each.'],
    plan: ['Your guest plan', ''],
  };
  const [title, sub] = titles[step];
  const planSub = step === 'plan' && e.date ? `${longDay(e.date, lang)} · ${formatTime(e.time, lang)} · ${tr('{0} adults, {1} children', [e.adults, e.children])}` : tr(sub);

  // Calendar
  const todayIso = iso(new Date());
  const thisMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells: (string | null)[] = [...Array(month.getDay()).fill(null), ...Array.from({ length: days }, (_, n) => iso(new Date(month.getFullYear(), month.getMonth(), n + 1)))];
  while (cells.length % 7) cells.push(null);
  const weekdays = Array.from({ length: 7 }, (_, d) => new Date(2026, 10, 1 + d).toLocaleDateString(locale(lang), { weekday: 'narrow' }));

  const cuisineChoices = CUISINE_CHOICES.filter((c) => candidates.some((x) => x.cuisine === c.key)).sort((a, b) => Number(usual.includes(b.key)) - Number(usual.includes(a.key)));

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.top}>
        <Pressable accessibilityRole="button" accessibilityLabel={tr('Back')} onPress={back} style={styles.round}>
          <T size={20} weight="bold">{isRTL() ? '›' : '‹'}</T>
        </Pressable>
        {i >= 0 && !openId ? (
          <View style={styles.bars} accessibilityLabel={tr('Step {0} of {1}', [i + 1, STEPS.length])}>
            {STEPS.map((s, n) => (
              <View key={s} style={[styles.bar, { backgroundColor: n <= i ? colors.espresso : colors.line }]} />
            ))}
          </View>
        ) : null}
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <T weight="extrabold" size={32} style={{ lineHeight: 38 }} accessibilityRole="header">{tr(title)}</T>
        {planSub ? <T color={colors.muted}>{planSub}</T> : null}

        {step === 'list' &&
          (saved === null ? (
            <ActivityIndicator color={colors.walnut} />
          ) : saved.length === 0 ? (
            <View style={styles.note}>
              <T size={14} color={colors.muted}>{tr('No guests planned. Tell Firdam when they arrive and it plans the menu and the cooking back from that time.')}</T>
            </View>
          ) : (
            saved.map((s) => (
              <Pressable key={s.id} accessibilityRole="button" onPress={() => open(s)} style={styles.row}>
                <View style={{ flex: 1, gap: 2 }}>
                  <T weight="bold">{longDay(s.event.date, lang)}</T>
                  <T size={13} color={colors.muted} numberOfLines={2}>
                    {[formatTime(s.event.time, lang), tr('{0} adults, {1} children', [s.event.adults, s.event.children]), s.menu.map((m) => tr(m.name)).join(', ')].filter(Boolean).join(' · ')}
                  </T>
                </View>
                <T size={20} weight="bold" color={colors.muted}>{isRTL() ? '‹' : '›'}</T>
              </Pressable>
            ))
          ))}

        {step === 'when' && (
          <>
            <View style={styles.cal}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={tr('Previous month')}
                  disabled={month <= thisMonth}
                  onPress={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
                  style={[styles.roundSm, month <= thisMonth && { opacity: 0.3 }]}
                >
                  <T weight="bold">{isRTL() ? '›' : '‹'}</T>
                </Pressable>
                <T weight="extrabold" size={17}>{month.toLocaleDateString(locale(lang), { month: 'long', year: 'numeric' })}</T>
                <Pressable accessibilityRole="button" accessibilityLabel={tr('Next month')} onPress={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} style={styles.roundSm}>
                  <T weight="bold">{isRTL() ? '‹' : '›'}</T>
                </Pressable>
              </View>
              <View style={styles.week}>
                {weekdays.map((w, n) => (
                  <T key={n} size={12} weight="bold" color={colors.muted} style={styles.cellText}>{w}</T>
                ))}
              </View>
              {Array.from({ length: cells.length / 7 }, (_, row) => (
                <View key={row} style={styles.week}>
                  {cells.slice(row * 7, row * 7 + 7).map((d, n) => {
                    if (!d) return <View key={n} style={styles.cell} />;
                    const past = d < todayIso;
                    const sel = d === e.date;
                    return (
                      <Pressable
                        key={d}
                        accessibilityRole="button"
                        accessibilityLabel={longDay(d, lang)}
                        accessibilityState={{ selected: sel, disabled: past }}
                        disabled={past}
                        onPress={() => set({ date: d })}
                        style={[styles.cell, sel && { backgroundColor: colors.espresso }, d === todayIso && !sel && { borderWidth: 1.5, borderColor: colors.gold }]}
                      >
                        <T weight={sel ? 'extrabold' : 'semibold'} size={15} color={sel ? colors.white : past ? colors.line : colors.espresso}>{Number(d.slice(8))}</T>
                      </Pressable>
                    );
                  })}
                </View>
              ))}
            </View>
            <Label>{tr('They arrive at')}</Label>
            <View style={[styles.row, { padding: 8, gap: 6 }]}>
              <Pressable accessibilityRole="button" accessibilityLabel={tr('Earlier')} onPress={() => set({ time: shiftTime(e.time, -30) })} style={styles.roundSm}>
                <T weight="bold">−</T>
              </Pressable>
              <T weight="extrabold" size={22} style={{ flex: 1, textAlign: 'center' }}>{formatTime(e.time, lang)}</T>
              <Pressable accessibilityRole="button" accessibilityLabel={tr('Later')} onPress={() => set({ time: shiftTime(e.time, 30) })} style={styles.roundSm}>
                <T weight="bold">+</T>
              </Pressable>
            </View>
            <Label>{tr('What will you serve? Pick all that apply')}</Label>
            <Chips
              choices={OCCASIONS.map((o) => ({ key: o.key, label: o.label }))}
              picked={e.occasions}
              onToggle={(key) => {
                const occasions = toggle(e.occasions, key as Occasion);
                set({ occasions, courses: defaultCourses(occasions) });
              }}
            />
          </>
        )}

        {step === 'who' && (
          <>
            <Stepper label={tr('Adults')} sub={tr('Including you')} value={e.adults} onChange={(v) => set({ adults: v })} />
            <Stepper label={tr('Children')} sub={tr('Children eat about ¾ of a portion')} value={e.children} onChange={(v) => set({ children: v })} />
            <Label>{tr('Any allergies among them?')}</Label>
            <Chips choices={ALLERGY_CHOICES} picked={e.allergies} onToggle={(key) => set((cur) => ({ allergies: toggle(cur.allergies, key) }))} />
            {familyAllergies.length ? <T size={13} color={colors.muted}>{tr('Your family’s allergies are always kept out too.')}</T> : null}
            <Label>{tr('Anything else?')}</Label>
            <Chips choices={GUEST_NEEDS.map((n) => ({ key: n.key, label: n.label }))} picked={e.needs} onToggle={(key) => set((cur) => ({ needs: toggle(cur.needs, key as GuestNeed) }))} />
          </>
        )}

        {step === 'menu' && (
          <>
            <Chips choices={COURSES.map((c) => ({ key: c.key, label: c.label }))} picked={e.courses} onToggle={(key) => set((cur) => ({ courses: toggle(cur.courses, key as Course) }))} />
            <Label>{tr('Cuisine (optional)')}</Label>
            {!recipes ? <ActivityIndicator color={colors.walnut} /> : <Chips choices={cuisineChoices} picked={e.cuisines} onToggle={(key) => set((cur) => ({ cuisines: toggle(cur.cuisines, key) }))} />}
            <T size={13} color={colors.muted}>{tr('Pick none and we’ll start from the cuisines you love.')}</T>
          </>
        )}

        {step === 'plan' &&
          (!menu || !recipes ? (
            <ActivityIndicator color={colors.walnut} />
          ) : menu.length === 0 ? (
            <View style={styles.note}>
              <T size={14} color={colors.muted}>{tr('No recipes fit all of these answers. Try another cuisine or fewer courses.')}</T>
            </View>
          ) : (
            <>
              {e.courses.map((course) => {
                const dishes = menu.filter((m) => m.course === course);
                const own = e.courseCuisines?.[course];
                const asked = own ? [own] : e.cuisines;
                const picker =
                  !openId && changing === course ? (
                    <View style={[styles.wrap, { paddingTop: 6 }]}>
                      <Pressable accessibilityRole="button" accessibilityState={{ selected: !own }} onPress={() => setCuisineFor(course, null)} style={[styles.mini, !own && styles.on]}>
                        <T size={13} weight="bold" color={!own ? colors.white : colors.espresso}>{e.cuisines.length ? tr('Same as the menu') : tr('Any cuisine')}</T>
                      </Pressable>
                      {cuisinesForCourse(candidates, course).map((c) => (
                        <Pressable key={c} accessibilityRole="button" accessibilityState={{ selected: own === c }} onPress={() => setCuisineFor(course, c)} style={[styles.mini, own === c && styles.on]}>
                          <T size={13} weight="bold" color={own === c ? colors.white : colors.espresso}>{tr(c)}</T>
                        </Pressable>
                      ))}
                    </View>
                  ) : null;
                const changeButton = !openId ? (
                  <Pressable accessibilityRole="button" hitSlop={8} onPress={() => setChanging(changing === course ? null : course)}>
                    <T size={13} weight="bold" color={colors.muted}>{tr('Change cuisine')}</T>
                  </Pressable>
                ) : null;
                if (!dishes.length)
                  return (
                    <View key={course} style={[styles.note, { gap: 4 }]}>
                      <T size={12} weight="extrabold" color={colors.sage}>{tr(COURSE_LABEL[course])}</T>
                      <T size={14} color={colors.muted}>
                        {asked.length
                          ? tr('No {0} dish for this course in Firdam yet. Pick another cuisine for it.', [asked.map((c) => tr(c)).join(', ')])
                          : tr('No dish fits this course yet.')}
                      </T>
                      {changeButton}
                      {picker}
                    </View>
                  );
                return dishes.map((m, n) => {
                  const r = recipeOf(m.key);
                  const cuisine = m.cuisine ?? r?.cuisine?.name ?? null;
                  return (
                    <View key={`${m.key}-${n}`} style={[styles.card, { flexDirection: 'column', alignItems: 'stretch' }]}>
                      <Pressable accessibilityRole="button" onPress={() => r && router.push({ pathname: '/recipe/[id]', params: { id: r.id } })} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                        <Photo uri={r ? recipeImage(r) : null} size={72} radius={14} />
                        <View style={{ flex: 1, gap: 2 }}>
                          <T size={12} weight="extrabold" color={colors.sage}>{tr(COURSE_LABEL[m.course])}{cuisine ? ` · ${tr(cuisine)}` : ''}</T>
                          <T weight="bold" numberOfLines={2}>{tr(m.name)}</T>
                          {m.note ? <T size={12} color={colors.muted}>{tr(m.note)}</T> : null}
                        </View>
                      </Pressable>
                      {!openId && n === 0 ? (
                        <View style={{ flexDirection: 'row', gap: 18, paddingTop: 8 }}>
                          <Pressable accessibilityRole="button" hitSlop={8} onPress={() => setRounds({ ...rounds, [m.course]: (rounds[m.course] ?? 0) + 1 })}>
                            <T size={13} weight="bold" color={colors.walnut}>{tr('Another idea')}</T>
                          </Pressable>
                          {changeButton}
                        </View>
                      ) : null}
                      {n === 0 ? picker : null}
                    </View>
                  );
                });
              })}
              {allergies.length > 0 || e.children > 0 ? (
                <View style={[styles.note, { backgroundColor: colors.sageTint }]}>
                  <T size={14}>
                    {allergies.length ? `${tr('Safe for:')} ${tr('free from {0}.', [allergies.map((a) => tr(a).toLowerCase()).join(', ')])} ` : ''}
                    {e.children > 0 ? tr('Children get smaller portions; keep their plates mild.') : ''}
                  </T>
                </View>
              ) : null}
              <View style={[styles.cal, { gap: 10 }]}>
                <T weight="bold" size={16}>{tr('Your plan')}</T>
                {plan.map((s, n) => {
                  const day = s.at.slice(0, 10);
                  const when = day === e.date ? formatTime(s.at.slice(11), lang) : `${longDay(day, lang)}, ${formatTime(s.at.slice(11), lang)}`;
                  const what =
                    s.kind === 'shop'
                      ? s.count
                        ? tr('Shop: {0} things for {1} people', [s.count, e.adults + e.children])
                        : tr('Check you have everything')
                      : s.kind === 'arrive'
                        ? e.occasions.length === 1 && e.occasions[0] === 'brunch' ? tr('Brunch is served') : tr('Guests arrive')
                        : `${s.label} · ${tr(s.dishName ?? '')} (${tr('{0} min', [s.minutes])})`;
                  return (
                    <View key={n} style={{ gap: 2 }}>
                      <T size={13} weight="extrabold" color={s.kind === 'arrive' ? colors.brickText : colors.espresso}>{when}</T>
                      <T size={14}>{what}</T>
                      {isLate(s) ? <T size={12} weight="bold" color={colors.brickText}>{tr('This time has passed: do it as soon as you can.')}</T> : null}
                    </View>
                  );
                })}
              </View>
              {openId ? (
                <Pressable accessibilityRole="button" onPress={remove} hitSlop={8} style={{ alignSelf: 'center' }}>
                  <T size={14} weight="bold" color={colors.muted}>{tr('Delete this guest plan')}</T>
                </Pressable>
              ) : null}
            </>
          ))}
      </ScrollView>

      <View style={styles.footer}>
        {step === 'list' && (
          <View style={{ gap: 8 }}>
            <Button label={tr('Plan for guests')} onPress={start} />
            <Button label={tr('Weekend brunch for the family')} variant="secondary" onPress={startBrunch} />
          </View>
        )}
        {step === 'when' && <Button label={tr('Next')} onPress={() => setStep('who')} disabled={!e.date || !e.occasions.length} />}
        {step === 'who' && <Button label={tr('Next')} onPress={() => setStep('menu')} disabled={e.adults + e.children === 0} />}
        {step === 'menu' && <Button label={tr('Make my plan')} onPress={() => (setRounds({}), setStep('plan'))} disabled={!e.courses.length} />}
        {step === 'plan' && menu && menu.length > 0 && !openId && (
          <Button label={toAddCount ? tr('Save and add {0} things to Shopping', [toAddCount]) : tr('Save my guest plan')} onPress={save} busy={busy} />
        )}
        {step === 'plan' && openId && toAddCount > 0 && (
          <Button
            label={tr('Add {0} things to Shopping', [toAddCount])}
            variant="secondary"
            busy={busy}
            onPress={async () => {
              setBusy(true);
              try {
                const n = await toShopping();
                showAlert(n ? tr('Added to Shopping ({0})', [n]) : tr('Already on your list'));
              } catch {
                showAlert(tr('Could not add to your shopping list'));
              }
              setBusy(false);
            }}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

function Label({ children }: { children: ReactNode }) {
  return <T weight="bold" size={13} color={colors.muted}>{children}</T>;
}

function Chips({ choices, picked, onToggle }: { choices: Choice[]; picked: string[]; onToggle: (k: string) => void }) {
  return (
    <View style={styles.wrap}>
      {choices.map((c) => {
        const on = picked.includes(c.key);
        return (
          <Pressable key={c.key} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => onToggle(c.key)} style={[styles.chip, on && styles.on]}>
            <T weight="bold" size={14} color={on ? colors.white : colors.espresso}>{tr(c.label)}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

function Stepper({ label, sub, value, onChange }: { label: string; sub: string; value: number; onChange: (v: number) => void }) {
  return (
    <View style={styles.row}>
      <View style={{ flex: 1 }}>
        <T weight="bold" size={17}>{label}</T>
        <T size={13} color={colors.muted}>{sub}</T>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={tr('Fewer')} onPress={() => onChange(Math.max(0, value - 1))} style={styles.round}>
        <T size={20} weight="bold">−</T>
      </Pressable>
      <T weight="extrabold" size={24} style={{ width: 34, textAlign: 'center' }}>{value}</T>
      <Pressable accessibilityRole="button" accessibilityLabel={tr('More')} onPress={() => onChange(Math.min(60, value + 1))} style={styles.round}>
        <T size={20} weight="bold">+</T>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.linen },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 8 },
  bars: { flex: 1, flexDirection: 'row', gap: 4 },
  bar: { flex: 1, height: 4, borderRadius: 2 },
  content: { padding: 20, gap: 14, paddingBottom: 40 },
  footer: { paddingHorizontal: 20, paddingBottom: 12, paddingTop: 6 },
  round: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  roundSm: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  mini: { height: 34, paddingHorizontal: 12, borderRadius: 17, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card, justifyContent: 'center' },
  chip: { height: 42, paddingHorizontal: 15, borderRadius: 21, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card, justifyContent: 'center' },
  on: { backgroundColor: colors.espresso, borderColor: colors.espresso },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: radius.lg, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card, padding: 14 },
  note: { backgroundColor: colors.tint, borderRadius: radius.md, padding: 12 },
  cal: { backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.line, borderRadius: 22, padding: 12, gap: 4 },
  week: { flexDirection: 'row' },
  cell: { flex: 1, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  cellText: { flex: 1, textAlign: 'center' },
  card: { flexDirection: 'row', gap: 12, alignItems: 'center', borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, padding: 10 },
});
