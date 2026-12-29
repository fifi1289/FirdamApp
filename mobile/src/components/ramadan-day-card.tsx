import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { showAlert } from '@/components/firdam-alert';
import { SetupGlyph } from '@/components/ramadan-setup';
import { Button, Card, T } from '@/components/ui';
import type { RecipeRow } from '@/lib/kitchen';
import { formatTime } from '@/lib/prayer';
import { supabase } from '@/lib/supabase';
import { tr } from '@/lib/i18n';
import { minutesOf } from '@/shared/plan-core';
import { loadGender, oddNightTonight, ODD_NIGHT_PLAN, type Gender } from '@/shared/ramadan-family';
import { canWait, nowAndNext, ramadanDayItems, type DayItem } from '@/shared/ramadan-day';
import type { DaytimeDay, DaytimeSlot } from '@/shared/ramadan-plan';
import { dayPortions, someDays, type RamadanJob, type RamadanSettings } from '@/shared/ramadan-setup';
import { colors } from '@/theme';

/** Remembered on this phone only. */
async function read(key: string): Promise<string[]> {
  try {
    return JSON.parse((await AsyncStorage.getItem(key)) ?? '[]') as string[];
  } catch {
    return [];
  }
}
const write = (key: string, value: string[]) => AsyncStorage.setItem(key, JSON.stringify(value)).catch(() => {});

const clockText = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date();
  d.setHours(h!, m!, 0, 0);
  return formatTime(d);
};

/** "Our Ramadan day": what to do now and after that, the whole day one tap away. Same as the website. */
export function RamadanDayCard({
  jobs,
  day,
  ramadanDay,
  ramadanYear,
  started,
  settings,
  portions,
  quickMain,
  daytime,
  leftover,
}: {
  jobs: RamadanJob[];
  day: { date: string; fajr: string; dhuhr?: string | null; asr?: string | null; maghrib: string; isha?: string | null };
  ramadanDay: number;
  ramadanYear: number;
  /** False before Ramadan: a preview, and nothing is counted. */
  started: boolean;
  settings: RamadanSettings;
  portions: number;
  quickMain: { name: string; minutes: number; use: () => void } | null;
  daytime?: DaytimeDay;
  leftover: RecipeRow | null;
}) {
  const [done, setDone] = useState<Set<string>>(new Set());
  const [tired, setTired] = useState(false);
  const [eating, setEating] = useState(false);
  const [notFasting, setNotFasting] = useState(false);
  const [gender, setGender] = useState<Gender>(null);
  const [saving, setSaving] = useState(false);
  const [all, setAll] = useState(false);
  const [clock, setClock] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setClock(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    let live = true;
    Promise.all([read(`firdam.ramadan-day.${day.date}`), read(`firdam.ramadan-eating.${day.date}`)]).then(([saved, ate]) => {
      if (!live) return;
      setDone(new Set(saved.filter((x) => x !== 'tired')));
      setTired(saved.includes('tired'));
      setEating(ate.length > 0);
    });
    return () => {
      live = false;
    };
  }, [day.date]);

  const remember = (nextDone: Set<string>, nextTired: boolean) => {
    setDone(nextDone);
    setTired(nextTired);
    write(`firdam.ramadan-day.${day.date}`, [...Array.from(nextDone), ...(nextTired ? ['tired'] : [])]);
  };

  const loadFast = useCallback(async () => {
    if (!started) return;
    const { data } = await supabase.from('ramadan_days').select('fast_status').eq('hijri_year', ramadanYear).eq('day', ramadanDay).maybeSingle();
    setNotFasting(data?.fast_status === 'excused' || data?.fast_status === 'missed');
  }, [started, ramadanYear, ramadanDay]);

  useEffect(() => {
    loadFast();
  }, [loadFast]);

  useEffect(() => {
    loadGender(supabase).then(setGender);
  }, []);

  // Private to this person: the day in their tracker and one more (or one less) day to make up. No reason is stored.
  const toggleFasting = async () => {
    const next = !notFasting;
    setNotFasting(next);
    if (!started) return;
    setSaving(true);
    const countedKey = `firdam.ramadan-counted.${ramadanYear}.${ramadanDay}`;
    try {
      const mark = await supabase
        .from('ramadan_days')
        .upsert({ hijri_year: ramadanYear, day: ramadanDay, fast_status: next ? 'excused' : null, updated_at: new Date().toISOString() }, { onConflict: 'user_id,hijri_year,day' });
      if (mark.error) throw mark.error;
      // Only take back a day this button added, never one the person counted themselves.
      if (!next && !(await read(countedKey)).length) return;
      const current = await supabase.from('fast_makeup').select('missed').eq('ramadan_year', ramadanYear).maybeSingle();
      if (current.error) throw current.error;
      const missed = Math.min(30, Math.max(0, (current.data?.missed ?? 0) + (next ? 1 : -1)));
      const count = await supabase.from('fast_makeup').upsert({ ramadan_year: ramadanYear, missed, updated_at: new Date().toISOString() }, { onConflict: 'user_id,ramadan_year' });
      if (count.error) throw count.error;
      await write(countedKey, next ? ['1'] : []);
    } catch {
      showAlert(tr('Could not save'), tr('Check your connection and try again.'));
      loadFast();
    } finally {
      setSaving(false);
    }
  };

  const toggleEating = () => {
    write(`firdam.ramadan-eating.${day.date}`, eating ? [] : ['1']);
    setEating(!eating);
  };

  // Who eats during the day today: those eating all Ramadan, someone today, or you.
  const eaters = settings.dayEaters;
  const meals: DaytimeSlot[] = dayPortions(eaters) > 0 || eating ? ['breakfast', 'lunch'] : notFasting ? ['lunch'] : [];
  const items = ramadanDayItems(jobs, day, settings, { tired, notFasting, ramadanDay, gender });
  for (const slot of meals) {
    const r = daytime?.[slot];
    if (r)
      items.push({
        id: `day-${slot}`,
        at: `${day.date}T${slot === 'breakfast' ? '08:00' : '12:30'}`,
        icon: slot === 'breakfast' ? 'egg' : 'utensils',
        title: slot === 'breakfast' ? 'Morning meal' : 'Lunch',
        minutes: minutesOf(r),
        dishName: r.name,
        recipeId: r.id,
      });
  }
  items.sort((a, b) => a.at.localeCompare(b.at));
  const hhmm = `${String(clock.getHours()).padStart(2, '0')}:${String(clock.getMinutes()).padStart(2, '0')}`;
  const [now, next] = nowAndNext(items, done, `${day.date}T${hhmm}`);

  const open = (id: string, forPortions?: number) => router.push(`/recipe/${id}${forPortions ? `?portions=${forPortions}` : ''}`);
  const dish = (i: DayItem) =>
    i.dishName ? (
      <T size={13.5} color={i.recipeId ? colors.walnut : colors.muted} onPress={i.recipeId ? () => open(i.recipeId!, i.id.startsWith('day-') ? undefined : portions) : undefined} numberOfLines={1}>
        {tr(i.dishName)}
      </T>
    ) : null;
  const recipeLine = (label: string, r: RecipeRow) => (
    <Pressable key={label} accessibilityRole="button" onPress={() => open(r.id)} style={{ paddingVertical: 3 }}>
      <T size={14}>
        <T size={14} weight="bold">
          {label}{' '}
        </T>
        <T size={14} color={colors.walnut}>
          {tr(r.name)}
        </T>
      </T>
    </Pressable>
  );

  return (
    <View style={{ gap: 10 }}>
      <Card style={{ gap: 12 }}>
        <T size={23} weight="extrabold">
          {notFasting ? tr('Maghrib at {0}', [clockText(day.maghrib)]) : tr('Iftar at {0}', [clockText(day.maghrib)])}
        </T>

        {items
          .filter((i) => i.until)
          .map((i) => (
            <View key={i.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <SetupGlyph icon={i.icon} size={18} />
              <T size={14} weight="semibold">
                {tr(i.title)} · {clockText(i.at.slice(11))} – {clockText(i.until!)}
              </T>
            </View>
          ))}
        {ramadanDay >= 20 ? (
          <Pressable accessibilityRole="button" onPress={() => router.push('/quran')} style={{ backgroundColor: colors.walnut, borderRadius: 16, padding: 14, gap: 4 }}>
            <T size={17} weight="extrabold" color={colors.white}>
              {tr('The last ten nights')}
            </T>
            <T size={13.5} color={colors.white}>
              {tr('Seek Laylat al-Qadr. Keep the rest of the day light.')}
            </T>
            {oddNightTonight(ramadanDay) !== null ? (
              <View style={{ backgroundColor: colors.card, borderRadius: 12, padding: 12, gap: 8, marginVertical: 4 }}>
                <T size={14} weight="bold">
                  {tr('Tonight is an odd night: {0}', [oddNightTonight(ramadanDay)!])}
                </T>
                {ODD_NIGHT_PLAN.map((x) => (
                  <View key={x.title} style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
                    <SetupGlyph icon={x.icon} size={18} />
                    <T size={13.5} style={{ flex: 1 }}>
                      {tr(x.title)}
                    </T>
                  </View>
                ))}
              </View>
            ) : null}
            <T size={14} weight="bold" color={colors.white}>
              {tr('Quran & duas')}
            </T>
          </Pressable>
        ) : null}
        {now ? (
          <View style={styles.now}>
            <T size={13} weight="bold" color={colors.walnut}>
              {tr('Now')} · {clockText(now.at.slice(11))}
            </T>
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
              <SetupGlyph icon={now.icon} size={28} />
              <View style={{ flex: 1 }}>
                <T size={18} weight="bold">
                  {tr(now.title)}
                </T>
                {dish(now)}
                {now.minutes > 0 ? (
                  <T size={13} color={colors.muted}>
                    {tr('{0} min', [now.minutes])}
                  </T>
                ) : null}
              </View>
            </View>
            <Button label={tr('Done')} onPress={() => remember(new Set(done).add(now.id), tired)} />
          </View>
        ) : (
          <T size={15} weight="semibold">
            {tr('That’s everything for today.')}
          </T>
        )}

        {next ? (
          <View style={{ gap: 2 }}>
            <T size={13} color={colors.muted}>
              {tr('After that')} · {clockText(next.at.slice(11))}
            </T>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <SetupGlyph icon={next.icon} size={18} />
              <T size={15} weight="semibold" style={{ flex: 1 }}>
                {tr(next.title)}
              </T>
            </View>
            {dish(next)}
          </View>
        ) : null}

        {someDays(eaters) ? <Button label={tr('Someone is eating today')} variant={eating ? 'primary' : 'secondary'} onPress={toggleEating} /> : null}
        {(eating || notFasting) && daytime ? (
          <View style={styles.box}>
            {leftover ? recipeLine(tr('Any left from yesterday? Warm it first:'), leftover) : null}
            {meals.map((slot) => (daytime[slot] ? recipeLine(`${slot === 'breakfast' ? tr('Morning meal') : tr('Lunch')}:`, daytime[slot]!) : null))}
          </View>
        ) : null}

        <Button label={tr('I’m tired today')} variant={tired ? 'primary' : 'secondary'} onPress={() => remember(done, !tired)} />
        {tired ? (
          <T size={13.5} color={colors.muted}>
            {tr('A lighter day. That is enough for today.')}
          </T>
        ) : null}
        {tired && jobs.some((j) => j.kind === 'ahead' && canWait(j)) ? (
          <T size={13.5} color={colors.muted}>
            {tr('Tonight’s prep is left out, so tomorrow’s cooking may take a little longer.')}
          </T>
        ) : null}
        {tired && quickMain ? (
          <Pressable accessibilityRole="button" onPress={quickMain.use} style={styles.box}>
            <T size={14} weight="bold">
              {tr('Cook this instead: {0}', [tr(quickMain.name)])}
            </T>
            <T size={12.5} color={colors.muted}>
              {tr('{0} min', [quickMain.minutes])}
            </T>
          </Pressable>
        ) : null}

        <View style={styles.links}>
          <Pressable accessibilityRole="button" onPress={() => setAll(!all)} style={styles.link}>
            <T size={14} weight="bold" color={colors.walnut}>
              {all ? tr('Show only what’s now') : tr('See my whole day')}
            </T>
          </Pressable>
          <Pressable accessibilityRole="button" disabled={saving} onPress={toggleFasting} style={styles.link}>
            <T size={14} weight="bold" color={notFasting ? colors.espresso : colors.walnut}>
              {notFasting ? tr('I am fasting today after all') : tr('I’m not fasting today')}
            </T>
          </Pressable>
        </View>
        {notFasting ? (
          <T size={13.5} color={colors.muted}>
            {started ? tr('Counted as one day to make up. Only you can see this.') : tr('Days are counted from the first day of Ramadan. Only you will see them.')}
          </T>
        ) : null}
      </Card>

      {all
        ? items.map((i) => (
            <View key={i.id} style={[styles.row, done.has(i.id) && { opacity: 0.6 }]}>
              <T size={13} weight="bold" style={{ width: 62 }}>
                {clockText(i.at.slice(11))}
              </T>
              <View style={styles.icon}>
                <SetupGlyph icon={i.icon} size={20} />
              </View>
              <View style={{ flex: 1 }}>
                <T size={14.5} weight="semibold">
                  {tr(i.title)}
                </T>
                {dish(i)}
              </View>
              {done.has(i.id) ? (
                <T size={12.5} weight="bold" color={colors.walnut}>
                  {tr('Done')}
                </T>
              ) : i.until ? (
                <T size={12.5} weight="bold">
                  {tr('until {0}', [clockText(i.until)])}
                </T>
              ) : i.minutes > 0 ? (
                <T size={12.5} weight="bold">
                  {tr('{0} min', [i.minutes])}
                </T>
              ) : null}
            </View>
          ))
        : null}
    </View>
  );
}

const styles = StyleSheet.create({
  now: { borderWidth: 2, borderColor: colors.walnut, borderRadius: 18, padding: 14, gap: 10 },
  box: { borderWidth: 1, borderColor: colors.line, borderRadius: 14, padding: 12, gap: 2 },
  links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 6 },
  link: { minHeight: 44, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 16, padding: 12 },
  icon: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' },
});
