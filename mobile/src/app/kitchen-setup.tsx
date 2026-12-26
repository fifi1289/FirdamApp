import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, T } from '@/components/ui';
import { getLang, isRTL, tr } from '@/lib/i18n';
import { patchKitchen } from '@/lib/kitchen-store';
import { loadPreferences } from '@/lib/kitchen';
import { supabase } from '@/lib/supabase';
import {
  ACTIVITY_CHOICES,
  DEFAULT_SLEEP,
  DEFAULT_WAKE,
  newActivity,
  type Activity,
  ALLERGY_CHOICES,
  COOK_AHEAD_CHOICES,
  CUISINE_CHOICES,
  DIET_CHOICES,
  DISLIKE_CHOICES,
  EMPTY_PROFILE,
  GOAL_CHOICES,
  MEAL_CHOICES,
  MORNING_MINUTES,
  RAMADAN_MEAL_CHOICES,
  REST_MINUTES,
  SETUP_STEPS,
  WEEKDAYS,
  WEEKDAY_SHORT,
  choicesInText,
  formatTime,
  fromRows,
  shiftTime,
  stepReady,
  toMealPreferences,
  toRow,
  withTextChoices,
  type Choice,
  type KitchenProfile,
} from '@/shared/setup-core';
import { colors, radius } from '@/theme';
import { CuisinePicker } from '@/components/cuisine-picker';

const TITLES: Record<(typeof SETUP_STEPS)[number], [string, string]> = {
  family: ['Who is eating at home?', 'Count everyone you usually cook for.'],
  allergies: ['Any allergies at home?', 'Tap all that apply. Recipes with these are never shown.'],
  dislikes: ['Anything you’d rather not eat?', 'Pick from the list or write it in your own words.'],
  cuisines: ['Which kitchens do you love?', 'Recipes will come from these. Pick as many as you like.'],
  diets: ['How do you like to eat?', 'Pick any that fit. You can change them any time.'],
  goals: ['What matters to you right now?', 'Pick any, or write your own.'],
  meals: ['Which meals should Firdam plan?', 'Pick as many as you like.'],
  busy: ['When are you busy?', 'Your usual work or school days. We plan cooking around them.'],
  cookTimes: ['When do you like to cook?', 'Pick all that work. We split each recipe to fit.'],
};

const toggle = (list: string[], key: string) => (list.includes(key) ? list.filter((k) => k !== key) : [...list, key]);

/** The kitchen setup: nine questions, one per page, before any recipe. Same as firdam.com/dashboard/kitchen/setup. */
export default function KitchenSetup() {
  const lang = getLang();
  const [p, setP] = useState<KitchenProfile | null>(null);
  const [prefs, setPrefs] = useState<Record<string, unknown> | null>(null);
  const [i, setI] = useState(0);
  const [saving, setSaving] = useState(false);
  const [otherActivity, setOtherActivity] = useState('');
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      supabase.from('kitchen_profiles').select('*').maybeSingle(),
      supabase.from('meal_preferences').select('*').maybeSingle(),
    ]).then(([k, m]) => {
      setPrefs(m.data as Record<string, unknown> | null);
      setP(k.data || m.data ? fromRows(k.data as never, m.data as never) : { ...EMPTY_PROFILE });
    });
  }, []);

  if (!p) {
    return (
      <SafeAreaView style={[styles.screen, { alignItems: 'center', justifyContent: 'center' }]}>
        <ActivityIndicator color={colors.walnut} />
      </SafeAreaView>
    );
  }

  const step = SETUP_STEPS[i];
  const set = (patch: Partial<KitchenProfile>) => setP({ ...p, ...patch });
  const last = i === SETUP_STEPS.length - 1;
  const [title, sub] = TITLES[step];

  const save = async (skipped: boolean) => {
    setSaving(true);
    setProblem(null);
    const now = new Date().toISOString();
    const final: KitchenProfile = {
      ...p,
      allergies: withTextChoices(p.allergies, p.allergiesNote, ALLERGY_CHOICES),
      dislikes: withTextChoices(p.dislikes, p.dislikesNote, DISLIKE_CHOICES),
      goals: withTextChoices(p.goals, p.goalsNote, GOAL_CHOICES),
    };
    const k = await supabase
      .from('kitchen_profiles')
      .upsert({ ...toRow(final), done_at: skipped ? null : now, skipped, updated_at: now } as never, { onConflict: 'user_id' });
    const mp = skipped
      ? { error: null }
      : await supabase.from('meal_preferences').upsert(
          {
            planning_duration: (prefs?.planning_duration as number) ?? 7,
            use_pantry_first: (prefs?.use_pantry_first as boolean) ?? false,
            ...toMealPreferences(final),
            updated_at: now,
          } as never,
          { onConflict: 'user_id' }
        );
    setSaving(false);
    if (k.error || mp.error) {
      setProblem(tr('Couldn’t save. Check your connection and try again.'));
      return;
    }
    if (!skipped) loadPreferences().then((np) => patchKitchen({ prefs: np })).catch(() => {});
    router.replace('/kitchen');
  };

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.top}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tr('Back')}
          onPress={() => (i === 0 ? (router.canGoBack() ? router.back() : router.replace('/')) : setI(i - 1))}
          style={styles.round}
        >
          <T size={20} weight="bold">{isRTL() ? '›' : '‹'}</T>
        </Pressable>
        <View style={styles.bars} accessibilityLabel={tr('Step {0} of {1}', [i + 1, SETUP_STEPS.length])}>
          {SETUP_STEPS.map((s, n) => (
            <View key={s} style={[styles.bar, { backgroundColor: n <= i ? colors.espresso : colors.line }]} />
          ))}
        </View>
        <Pressable accessibilityRole="button" onPress={() => save(true)} disabled={saving} hitSlop={10}>
          <T weight="bold" size={14} color={colors.muted}>{tr('Later')}</T>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <T weight="extrabold" size={32} style={{ lineHeight: 38 }} accessibilityRole="header">{tr(title)}</T>
        <T color={colors.muted}>{tr(sub)}</T>

        {step === 'family' && (
          <View style={{ gap: 10 }}>
            <Stepper label={tr('Adults')} sub={tr('Including you')} value={p.family.adults} onChange={(v) => set({ family: { ...p.family, adults: v } })} />
            <Stepper label={tr('Children')} sub={tr('They get a milder version when needed')} value={p.family.children} onChange={(v) => set({ family: { ...p.family, children: v } })} />
          </View>
        )}

        {step === 'allergies' && (
          <>
            <Tiles choices={ALLERGY_CHOICES} picked={p.allergies} onToggle={(k) => set({ allergies: toggle(p.allergies, k) })} />
            <OwnWords
              value={p.allergiesNote}
              onChange={(v) => set({ allergiesNote: v })}
              found={choicesInText(p.allergiesNote, ALLERGY_CHOICES)}
              choices={ALLERGY_CHOICES}
              unknownWarning={tr('We couldn’t match this to an allergy we can filter. Please check ingredients for it yourself, or pick from the list.')}
            />
          </>
        )}

        {step === 'dislikes' && (
          <>
            <Chips choices={DISLIKE_CHOICES} picked={p.dislikes} onToggle={(k) => set({ dislikes: toggle(p.dislikes, k) })} />
            <OwnWords value={p.dislikesNote} onChange={(v) => set({ dislikesNote: v })} found={choicesInText(p.dislikesNote, DISLIKE_CHOICES)} choices={DISLIKE_CHOICES} />
          </>
        )}

        {step === 'cuisines' && <CuisinePicker options={CUISINE_CHOICES} suggest={10} picked={p.cuisines} onToggle={(k) => set({ cuisines: toggle(p.cuisines, k) })} />}

        {step === 'diets' && (
          <Tiles
            choices={DIET_CHOICES}
            picked={p.diets}
            onToggle={(k) => set({ diets: k === 'Everything' ? (p.diets.includes(k) ? [] : ['Everything']) : toggle(p.diets.filter((d) => d !== 'Everything'), k) })}
          />
        )}

        {step === 'goals' && (
          <>
            <Tiles choices={GOAL_CHOICES} picked={p.goals} onToggle={(k) => set({ goals: toggle(p.goals, k) })} />
            <OwnWords value={p.goalsNote} onChange={(v) => set({ goalsNote: v })} found={choicesInText(p.goalsNote, GOAL_CHOICES)} choices={GOAL_CHOICES} />
          </>
        )}

        {step === 'meals' && (
          <>
            <Tiles choices={MEAL_CHOICES} picked={p.meals} onToggle={(k) => set({ meals: toggle(p.meals, k) })} />
            <Label>{tr('During Ramadan')}</Label>
            <Tiles choices={RAMADAN_MEAL_CHOICES} picked={p.ramadanMeals} onToggle={(k) => set({ ramadanMeals: toggle(p.ramadanMeals, k) })} />
          </>
        )}

        {step === 'busy' && (
          <>
            <Label>{tr('Days you are out')}</Label>
            <View style={styles.week}>
              {WEEKDAYS.map((d) => {
                const on = p.busy.days.includes(d);
                return (
                  <Pressable
                    key={d}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    onPress={() => set({ busy: { ...p.busy, days: on ? p.busy.days.filter((x) => x !== d) : [...p.busy.days, d] } })}
                    style={[styles.day, on && styles.on]}
                  >
                    <T weight="bold" size={13} color={on ? colors.white : colors.espresso}>{tr(WEEKDAY_SHORT[d])}</T>
                  </Pressable>
                );
              })}
            </View>
            {p.busy.days.length > 0 && (
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <TimeStepper label={tr('You leave at')} value={p.busy.leave} lang={lang} onChange={(v) => set({ busy: { ...p.busy, leave: v } })} />
                <TimeStepper label={tr('You get home at')} value={p.busy.back} lang={lang} onChange={(v) => set({ busy: { ...p.busy, back: v } })} />
              </View>
            )}
            <Label>{tr('Your day')}</Label>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TimeStepper label={tr('You wake up at')} value={p.busy.wake || DEFAULT_WAKE} lang={lang} onChange={(v) => set({ busy: { ...p.busy, wake: v } })} />
              <TimeStepper label={tr('You go to sleep at')} value={p.busy.sleep || DEFAULT_SLEEP} lang={lang} onChange={(v) => set({ busy: { ...p.busy, sleep: v } })} />
            </View>
            <Label>{tr('Other things in your day')}</Label>
            <T size={13} color={colors.muted}>{tr('Nothing is planned in the kitchen during them.')}</T>
            {(p.busy.activities ?? []).map((a, n) => {
              const put = (next: Partial<Activity>) => set({ busy: { ...p.busy, activities: (p.busy.activities ?? []).map((x, j) => (j === n ? { ...x, ...next } : x)) } });
              return (
                <View key={n} style={styles.activity}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <T weight="bold">{tr(a.label)}</T>
                    <Pressable accessibilityRole="button" onPress={() => set({ busy: { ...p.busy, activities: (p.busy.activities ?? []).filter((_, j) => j !== n) } })}>
                      <T size={13} weight="semibold" color={colors.brickText}>{tr('Remove')}</T>
                    </Pressable>
                  </View>
                  <View style={styles.week}>
                    {WEEKDAYS.map((d) => {
                      const on = a.days.includes(d);
                      return (
                        <Pressable key={d} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => put({ days: on ? a.days.filter((x) => x !== d) : [...a.days, d] })} style={[styles.day, { height: 40 }, on && styles.on]}>
                          <T weight="bold" size={12} color={on ? colors.white : colors.espresso}>{tr(WEEKDAY_SHORT[d])}</T>
                        </Pressable>
                      );
                    })}
                  </View>
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <TimeStepper label={tr('From')} value={a.from} lang={lang} onChange={(v) => put({ from: v })} />
                    <TimeStepper label={tr('To')} value={a.to} lang={lang} onChange={(v) => put({ to: v })} />
                  </View>
                </View>
              );
            })}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {ACTIVITY_CHOICES.filter((c) => !(p.busy.activities ?? []).some((a) => a.label === c)).map((c) => (
                <Pressable key={c} accessibilityRole="button" onPress={() => set({ busy: { ...p.busy, activities: [...(p.busy.activities ?? []), newActivity(c)] } })} style={styles.addChip}>
                  <T size={13.5} weight="semibold">+ {tr(c)}</T>
                </Pressable>
              ))}
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput value={otherActivity} onChangeText={setOtherActivity} placeholder={tr('Something else')} placeholderTextColor={colors.muted} style={styles.otherInput} />
              <Pressable
                accessibilityRole="button"
                disabled={!otherActivity.trim()}
                onPress={() => {
                  set({ busy: { ...p.busy, activities: [...(p.busy.activities ?? []), newActivity(otherActivity.trim().slice(0, 40))] } });
                  setOtherActivity('');
                }}
                style={[styles.addChip, { justifyContent: 'center', opacity: otherActivity.trim() ? 1 : 0.4 }]}
              >
                <T weight="bold">{tr('Add')}</T>
              </Pressable>
            </View>
            <Label>{tr('Cook ahead on free days?')}</Label>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {COOK_AHEAD_CHOICES.map((c) => (
                <Pressable
                  key={c.key}
                  accessibilityRole="button"
                  accessibilityState={{ selected: p.cookAhead === c.key }}
                  onPress={() => set({ cookAhead: c.key })}
                  style={[styles.pill, p.cookAhead === c.key && styles.on]}
                >
                  <T weight="bold" color={p.cookAhead === c.key ? colors.white : colors.espresso}>{tr(c.label)}</T>
                </Pressable>
              ))}
            </View>
          </>
        )}

        {step === 'cookTimes' && (
          <View style={{ gap: 10 }}>
            {p.busy.days.length > 0 && (
              <View style={styles.note}>
                <T size={14}>{tr('On work days you get home at {0}.', [formatTime(p.busy.back, lang)])}</T>
              </View>
            )}
            <Slot title={tr('In the morning, before work')} sub={tr('Small jobs: a dough, a marinade, soaking')} on={p.cookSlots.morning} onToggle={() => set({ cookSlots: { ...p.cookSlots, morning: !p.cookSlots.morning } })}>
              <MiniChoice values={MORNING_MINUTES} value={p.cookSlots.morningMinutes} onPick={(v) => set({ cookSlots: { ...p.cookSlots, morningMinutes: v } })} />
            </Slot>
            <Slot title={tr('Right when I get home')} sub={tr('Start cooking straight away')} on={p.cookSlots.whenHome} onToggle={() => set({ cookSlots: { ...p.cookSlots, whenHome: !p.cookSlots.whenHome } })} />
            <Slot title={tr('After a rest')} sub={tr('Firdam keeps this time free for you')} on={p.cookSlots.afterRest} onToggle={() => set({ cookSlots: { ...p.cookSlots, afterRest: !p.cookSlots.afterRest } })}>
              <MiniChoice values={REST_MINUTES} value={p.cookSlots.restMinutes} onPick={(v) => set({ cookSlots: { ...p.cookSlots, restMinutes: v } })} />
            </Slot>
            <Slot title={tr('Later in the evening')} sub={tr('After dinner, or after taraweeh in Ramadan')} on={p.cookSlots.evening} onToggle={() => set({ cookSlots: { ...p.cookSlots, evening: !p.cookSlots.evening } })} />
            <Slot title={tr('On my day off')} sub={tr('Cook ahead for the busy days')} on={p.cookSlots.dayOff} onToggle={() => set({ cookSlots: { ...p.cookSlots, dayOff: !p.cookSlots.dayOff } })} />
          </View>
        )}
      </ScrollView>

      <View style={styles.footer}>
        {problem && <T color={colors.brickText} size={14} style={{ marginBottom: 8 }}>{problem}</T>}
        <Button
          label={last ? tr('Show my recipes') : tr('Next')}
          onPress={() => (last ? save(false) : setI(i + 1))}
          busy={saving}
          disabled={!stepReady(step, p)}
        />
      </View>
    </SafeAreaView>
  );
}

function Label({ children }: { children: ReactNode }) {
  return <T weight="bold" size={13} color={colors.muted}>{children}</T>;
}

function Tiles({ choices, picked, onToggle }: { choices: Choice[]; picked: string[]; onToggle: (k: string) => void }) {
  return (
    <View style={styles.grid}>
      {choices.map((c) => {
        const on = picked.includes(c.key);
        return (
          <Pressable key={c.key} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => onToggle(c.key)} style={[styles.tile, on && styles.on]}>
            {on && (
              <View style={styles.tick}>
                <T weight="extrabold" size={13} color={colors.espresso}>✓</T>
              </View>
            )}
            <T weight="bold" size={16} color={on ? colors.white : colors.espresso}>{tr(c.label)}</T>
          </Pressable>
        );
      })}
    </View>
  );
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

function OwnWords({ value, onChange, found, choices, unknownWarning }: { value: string; onChange: (v: string) => void; found: string[]; choices: Choice[]; unknownWarning?: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Label>{tr('Something else? Write it here')}</Label>
      <TextInput
        value={value}
        onChangeText={(v) => onChange(v.slice(0, 300))}
        multiline
        accessibilityLabel={tr('Something else? Write it here')}
        style={[styles.input, { textAlign: isRTL() ? 'right' : 'left' }]}
        placeholderTextColor={colors.muted}
      />
      {value.trim().length > 2 &&
        (found.length ? (
          <T size={13} color={colors.muted}>
            {tr('We understood: {0}', [found.map((k) => tr(choices.find((c) => c.key === k)?.label ?? k)).join(', ')])}
          </T>
        ) : unknownWarning ? (
          <T size={13} color={colors.brickText}>{unknownWarning}</T>
        ) : null)}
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
      <Pressable accessibilityRole="button" accessibilityLabel={tr('More')} onPress={() => onChange(Math.min(30, value + 1))} style={styles.round}>
        <T size={20} weight="bold">+</T>
      </Pressable>
    </View>
  );
}

function TimeStepper({ label, value, lang, onChange }: { label: string; value: string; lang: string; onChange: (v: string) => void }) {
  return (
    <View style={{ flex: 1, gap: 6 }}>
      <Label>{label}</Label>
      <View style={[styles.row, { padding: 8, gap: 6 }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={tr('Earlier')} onPress={() => onChange(shiftTime(value, -30))} style={styles.roundSm}>
          <T weight="bold">−</T>
        </Pressable>
        <T weight="extrabold" size={16} style={{ flex: 1, textAlign: 'center' }}>{formatTime(value, lang)}</T>
        <Pressable accessibilityRole="button" accessibilityLabel={tr('Later')} onPress={() => onChange(shiftTime(value, 30))} style={styles.roundSm}>
          <T weight="bold">+</T>
        </Pressable>
      </View>
    </View>
  );
}

function Slot({ title, sub, on, onToggle, children }: { title: string; sub: string; on: boolean; onToggle: () => void; children?: ReactNode }) {
  return (
    <View style={[styles.slot, on && styles.on]}>
      <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onToggle} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <T weight="bold" size={16} color={on ? colors.white : colors.espresso}>{title}</T>
          <T size={13} color={on ? colors.goldText : colors.muted}>{sub}</T>
        </View>
        <View style={[styles.check, on ? { backgroundColor: colors.gold, borderWidth: 0 } : null]}>
          {on && <T weight="extrabold" size={13} color={colors.espresso}>✓</T>}
        </View>
      </Pressable>
      {on && children ? <View style={{ marginTop: 10 }}>{children}</View> : null}
    </View>
  );
}

function MiniChoice({ values, value, onPick }: { values: number[]; value: number; onPick: (v: number) => void }) {
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      {values.map((v) => (
        <Pressable
          key={v}
          accessibilityRole="button"
          accessibilityState={{ selected: v === value }}
          onPress={() => onPick(v)}
          style={[styles.mini, v === value && { backgroundColor: colors.gold }]}
        >
          <T weight="bold" size={13} color={v === value ? colors.espresso : colors.white}>
            {v >= 60 ? tr('{0} h {1}', [Math.floor(v / 60), v % 60 ? String(v % 60) : '']).trim() : tr('{0} min', [v])}
          </T>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.linen },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 8 },
  bars: { flex: 1, flexDirection: 'row', gap: 4 },
  bar: { flex: 1, height: 4, borderRadius: 2 },
  content: { padding: 20, gap: 16, paddingBottom: 40 },
  footer: { paddingHorizontal: 20, paddingBottom: 12, paddingTop: 6 },
  round: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  roundSm: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { width: '48%', flexGrow: 1, minHeight: 76, borderRadius: radius.xl, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card, padding: 14, justifyContent: 'flex-end' },
  tick: { position: 'absolute', top: 10, end: 10, width: 24, height: 24, borderRadius: 12, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  on: { backgroundColor: colors.espresso, borderColor: colors.espresso },
  activity: { gap: 10, padding: 12, borderRadius: 18, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  addChip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  otherInput: { flex: 1, height: 44, borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, paddingHorizontal: 14, color: colors.espresso, fontSize: 15 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { height: 42, paddingHorizontal: 15, borderRadius: 21, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card, justifyContent: 'center' },
  input: { minHeight: 64, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card, padding: 12, fontSize: 16, color: colors.espresso },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: radius.lg, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card, padding: 14 },
  week: { flexDirection: 'row', gap: 6 },
  day: { flex: 1, height: 48, borderRadius: 16, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  pill: { flex: 1, height: 48, borderRadius: 16, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  note: { backgroundColor: colors.tint, borderRadius: radius.md, padding: 12 },
  slot: { borderRadius: radius.lg, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card, padding: 14 },
  check: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  mini: { height: 32, paddingHorizontal: 12, borderRadius: 16, backgroundColor: 'rgba(255,253,249,0.12)', justifyContent: 'center' },
});
