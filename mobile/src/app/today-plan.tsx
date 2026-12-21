import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/art';
import { Button, T } from '@/components/ui';
import { getLang, isRTL, tr } from '@/lib/i18n';
import { showAlert } from '@/components/firdam-alert';
import { formatDateISO, loadRecipes, mealImage, saveWeekPlan } from '@/lib/kitchen';
import { getKitchenRemindersOn, scheduleKitchenReminders, setKitchenRemindersOn } from '@/lib/kitchen-reminders';
import { patchKitchen, useKitchen } from '@/lib/kitchen-store';
import { tiredTonight } from '@/shared/plan-core';
import { timesFor, usePrayerSettings } from '@/lib/prayer';
import { todayItemTitle } from '@/lib/today';
import { supabase } from '@/lib/supabase';
import { dayMeals, planDay, type DayItem, type StoredStage } from '@/shared/day-plan';
import { insideRamadan } from '@/shared/makeup-core';
import { formatTime, fromRows, type KitchenProfile } from '@/shared/setup-core';
import { guestJobsOn } from '@/shared/guests-core';
import { colors, radius } from '@/theme';

const pad = (n: number) => String(n).padStart(2, '0');
const hhmm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

function minutesLabel(n: number): string {
  if (n < 60) return tr('{0} min', [n]);
  return tr('{0} h {1}', [Math.floor(n / 60), n % 60 ? pad(n % 60) : '']).trim();
}

const itemTitle = todayItemTitle;

/** Today in the kitchen: every job at its time, around work, rest and prayers. Same as firdam.com/dashboard/kitchen/today. */
export default function TodayPlanScreen() {
  const k = useKitchen();
  const lang = getLang();
  const { settings } = usePrayerSettings();
  const [profile, setProfile] = useState<KitchenProfile | null>(null);
  const [facts, setFacts] = useState<Record<string, { make_ahead: boolean | null; fridge_days: number | null }>>({});
  const [stages, setStages] = useState<Record<string, StoredStage[]>>({});

  const now = useMemo(() => new Date(), []);
  const today = formatDateISO(now);
  const tomorrow = useMemo(() => {
    const d = new Date(now);
    d.setDate(d.getDate() + 1);
    return d;
  }, [now]);
  const ramadan = insideRamadan(today);

  const dayOf = (date: string) => {
    for (const wk of [k.week, k.nextWeek]) {
      const d = wk?.plan.days.find((x) => x.date === date);
      if (d) return d.meals.map((m) => ({ ...m, image: mealImage(m) }));
    }
    return [];
  };
  const todayMeals = dayOf(today);
  const tomorrowMeals = dayOf(formatDateISO(tomorrow));
  const ids = [...todayMeals, ...tomorrowMeals].map((m) => m.id).filter((id) => /^[0-9a-f-]{36}$/.test(id));
  const idKey = [...new Set(ids)].sort().join(',');

  const [guestJobs, setGuestJobs] = useState<ReturnType<typeof guestJobsOn>>([]);
  useEffect(() => {
    const end = new Date(now);
    end.setDate(end.getDate() + 3);
    supabase
      .from('guest_events')
      .select('event_date, adults, children, steps')
      .gte('event_date', today)
      .lte('event_date', formatDateISO(end))
      .then(({ data }) => setGuestJobs(guestJobsOn((data ?? []) as never[], today)));
  }, [today, now]);

  useEffect(() => {
    Promise.all([
      supabase.from('kitchen_profiles').select('*').maybeSingle(),
      supabase.from('meal_preferences').select('*').maybeSingle(),
    ]).then(([kp, mp]) => setProfile(fromRows(kp.data as never, mp.data as never)));
  }, []);

  useEffect(() => {
    if (!idKey) return;
    const list = idKey.split(',');
    Promise.all([
      supabase.from('recipes').select('id, make_ahead, fridge_days').in('id', list),
      supabase.from('recipe_stages').select('recipe_id, stages').in('recipe_id', list),
    ]).then(([f, s]) => {
      setFacts(Object.fromEntries(((f.data ?? []) as { id: string; make_ahead: boolean | null; fridge_days: number | null }[]).map((r) => [r.id, r])));
      setStages(Object.fromEntries(((s.data ?? []) as { recipe_id: string; stages: StoredStage[] }[]).map((r) => [r.recipe_id, r.stages])));
    });
  }, [idKey]);

  const prayers = useMemo(() => {
    if (!settings?.place) return {};
    const t = timesFor(settings, settings.place, now).times;
    return { fajr: hhmm(t.fajr), dhuhr: hhmm(t.dhuhr), asr: hhmm(t.asr), maghrib: hhmm(t.maghrib), isha: hhmm(t.isha) };
  }, [settings, now]);

  const plan = useMemo(() => {
    if (!profile) return null;
    const opts = { ramadan, ramadanMeals: profile.ramadanMeals, lang, facts, stages };
    return planDay({
      profile,
      weekday: now.getDay(),
      meals: dayMeals(todayMeals, opts),
      tomorrowMeals: dayMeals(tomorrowMeals, opts),
      tomorrowWeekday: tomorrow.getDay(),
      prayers,
      ramadan,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile, facts, stages, prayers, ramadan, lang, idKey, k.week, k.nextWeek]);

  // Reminders at each job's time, rescheduled whenever the plan changes.
  const [remind, setRemind] = useState(true);
  useEffect(() => {
    getKitchenRemindersOn().then(setRemind);
  }, []);
  useEffect(() => {
    if (plan) scheduleKitchenReminders(now, plan.items, itemTitle).catch(() => {});
  }, [plan, now, remind]);

  // "I'm tired tonight": tonight's dinner (or iftar) becomes a quick one, the planned one moves to tomorrow.
  const tonight = k.week?.plan.days.find((d) => d.date === today)?.meals.find((m) => m.type === 'dinner');
  const [swapping, setSwapping] = useState(false);
  const tired = () => {
    if (!tonight || !k.week || !k.prefs) return;
    showAlert(tr('Tired tonight?'), tr('We’ll swap {0} for something ready in 20 minutes, and move {0} to tomorrow.', [tr(tonight.name)]), [
      { text: tr('Keep my plan'), style: 'cancel' },
      {
        text: tr('Swap it'),
        onPress: async () => {
          setSwapping(true);
          try {
            const res = tiredTonight(k.week!.plan, today, 'dinner', await loadRecipes(), k.prefs!, k.household?.portions ?? 2);
            if (!res) {
              showAlert(tr('No quick recipe fits your family’s choices right now.'));
              return;
            }
            const id = await saveWeekPlan(res.plan, k.prefs!, k.week!.id);
            patchKitchen({ week: { id, plan: res.plan } });
            showAlert(tr('Tonight: {0}', [tr(res.quick.name)]), res.moved ? tr('{0} moved to tomorrow. Your shopping list follows the new plan.', [tr(res.moved.name)]) : undefined);
          } catch {
            showAlert(tr('Couldn’t save. Check your connection and try again.'));
          } finally {
            setSwapping(false);
          }
        },
      },
    ]);
  };

  // Jobs ticked off today, kept on this phone until tomorrow.
  const doneKey = `firdam.kitchen-done.${today}`;
  const [done, setDone] = useState<string[]>([]);
  useEffect(() => {
    AsyncStorage.getItem(doneKey).then((v) => setDone(v ? (JSON.parse(v) as string[]) : [])).catch(() => {});
  }, [doneKey]);
  const toggleDone = (key: string) => {
    const next = done.includes(key) ? done.filter((d) => d !== key) : [...done, key];
    setDone(next);
    AsyncStorage.setItem(doneKey, JSON.stringify(next)).catch(() => {});
  };
  const jobs = (plan?.items ?? []).filter((i) => i.kind === 'cook' || i.kind === 'ahead');
  const tonightJobs = (plan?.items ?? []).filter((i) => i.kind === 'tomorrow');
  const jobKey = (i: DayItem) => `${i.at}|${i.mealId ?? ''}|${i.title}`;

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.top}>
        <Pressable accessibilityRole="button" accessibilityLabel={tr('Back')} onPress={() => (router.canGoBack() ? router.back() : router.replace('/kitchen'))} style={styles.round}>
          <T size={20} weight="bold">{isRTL() ? '›' : '‹'}</T>
        </Pressable>
        <T weight="extrabold" size={24} accessibilityRole="header" style={{ flex: 1 }}>
          {tr('Today in the kitchen')}
        </T>
        <Pressable
          accessibilityRole="switch"
          accessibilityState={{ checked: remind }}
          accessibilityLabel={tr('Remind me at each step')}
          onPress={() => {
            setRemind(!remind);
            setKitchenRemindersOn(!remind);
            showAlert(!remind ? tr('Reminders on') : tr('Reminders off'), !remind ? tr('A notification when it’s time to start each job.') : undefined);
          }}
          style={[styles.round, remind && { backgroundColor: colors.sage, borderColor: colors.sage }]}
        >
          <Icon name="bell" size={20} color={remind ? colors.white : colors.muted} />
        </Pressable>
      </View>
      {!plan || k.loading ? (
        <ActivityIndicator color={colors.walnut} style={{ marginTop: 40 }} />
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          {guestJobs.length > 0 ? (
            <Pressable accessibilityRole="button" onPress={() => router.push('/guests')} style={styles.guests}>
              <T weight="bold" size={16}>{tr('For your guests')}</T>
              {guestJobs.map((s, n) => (
                <View key={n} style={{ flexDirection: 'row', gap: 10 }}>
                  <T size={13} weight="bold" color={colors.muted} style={{ width: 64 }}>{formatTime(s.at.slice(11), lang)}</T>
                  <T size={14} style={{ flex: 1 }}>
                    {s.kind === 'shop'
                      ? s.count
                        ? tr('Shop: {0} things for {1} people', [s.count, s.people])
                        : tr('Check you have everything')
                      : s.kind === 'arrive'
                        ? tr('Guests arrive')
                        : `${s.label} · ${tr(s.dishName ?? '')}`}
                  </T>
                </View>
              ))}
            </Pressable>
          ) : null}
          {!todayMeals.length && !tomorrowMeals.length ? (
            <View style={styles.empty}>
              <T weight="bold" style={{ textAlign: 'center' }}>{tr('No meals planned for today yet.')}</T>
              <Button label={tr('Plan my week')} onPress={() => router.push('/kitchen?section=plan')} />
            </View>
          ) : (
            <>
              {jobs.length ? (
                jobs.map((i) => <Job key={jobKey(i)} item={i} lang={lang} done={done.includes(jobKey(i))} onToggle={() => toggleDone(jobKey(i))} />)
              ) : (
                <T color={colors.muted}>{tr('Nothing left to cook today.')}</T>
              )}
              {tonightJobs.length ? (
                <>
                  <T weight="extrabold" size={17} style={{ marginTop: 10 }}>
                    {tr('Tonight, for tomorrow')}
                  </T>
                  {tonightJobs.map((i) => (
                    <Job key={jobKey(i)} item={i} lang={lang} done={done.includes(jobKey(i))} onToggle={() => toggleDone(jobKey(i))} />
                  ))}
                </>
              ) : null}
            </>
          )}
          <View style={{ alignItems: 'center', gap: 14, marginTop: 12 }}>
            {tonight && !tonight.needsAI ? (
              <Pressable accessibilityRole="button" onPress={tired} disabled={swapping} hitSlop={8}>
                <T size={14} weight="bold" color={colors.walnut}>{swapping ? '…' : tr('I’m tired tonight')}</T>
              </Pressable>
            ) : null}
            <Pressable accessibilityRole="link" onPress={() => router.push('/kitchen-setup')} hitSlop={8}>
              <T size={13} weight="bold" color={colors.muted}>{tr('Change my kitchen answers')}</T>
            </Pressable>
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

/** One job: when to start, the dish, how long, and a tick when it's done. */
function Job({ item: i, lang, done, onToggle }: { item: DayItem; lang: string; done: boolean; onToggle: () => void }) {
  const open = () => (i.mealId && /^[0-9a-f-]{36}$/.test(i.mealId) ? router.push({ pathname: '/recipe/[id]', params: { id: i.mealId } }) : router.push('/kitchen?section=plan'));
  return (
    <View style={[styles.task, done && { opacity: 0.55 }]}>
      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: done }} accessibilityLabel={itemTitle(i)} onPress={onToggle} hitSlop={8} style={[styles.tick, done && styles.tickOn]}>
        {done ? <T size={14} weight="bold" color={colors.white}>✓</T> : null}
      </Pressable>
      <Pressable accessibilityRole="button" onPress={open} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T size={12.5} weight="bold" color={colors.sage}>
            {i.kind === 'tomorrow' ? tr('Tonight') : tr('Start at {0}', [formatTime(i.at, lang)])}
            {i.minutes ? ` · ${minutesLabel(i.minutes)}` : ''}
          </T>
          <T weight="bold" size={15} style={done ? { textDecorationLine: 'line-through' } : undefined}>
            {itemTitle(i)}
          </T>
          <T size={13} color={colors.muted} numberOfLines={1}>{tr(i.name ?? '')}</T>
        </View>
        {i.image ? <Image source={{ uri: i.image }} style={styles.photo} /> : null}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  guests: { backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.line, borderRadius: 20, padding: 14, gap: 8 },
  screen: { flex: 1, backgroundColor: colors.linen },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 8 },
  round: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 20, gap: 10, paddingBottom: 40 },
  stat: { flex: 1, backgroundColor: colors.tint, borderRadius: radius.md, paddingVertical: 10, paddingHorizontal: 12 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  time: { width: 64, textAlign: 'right', paddingTop: 12 },
  prayer: { flex: 1, backgroundColor: colors.espresso, borderRadius: radius.md, paddingVertical: 12, paddingHorizontal: 14 },
  home: { flex: 1, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.gold, borderRadius: radius.md, paddingVertical: 12, paddingHorizontal: 14 },
  task: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.line, borderRadius: radius.lg, padding: 12 },
  tick: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: colors.sand, alignItems: 'center', justifyContent: 'center' },
  tickOn: { backgroundColor: colors.sage, borderColor: colors.sage },
  photo: { width: 52, height: 52, borderRadius: 12 },
  remind: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1.5, borderColor: colors.line, padding: 12 },
  empty: { gap: 12, backgroundColor: colors.card, borderRadius: radius.lg, padding: 20 },
});
