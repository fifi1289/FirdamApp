import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { showAlert } from '@/components/firdam-alert';
import { Button, Card, T } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { locale, tr } from '@/lib/i18n';
import { addQuranPages, EID_LIST, KHATMA_CHOICES, loadQuranGoal, PAGE_STEPS, QURAN_PAGES, setQuranGoal, type QuranGoal } from '@/shared/ramadan-family';
import { colors } from '@/theme';

/** One Quran goal for the whole family, the same as on firdam.com. */
export function FamilyQuranCard({ year, day, started }: { year: number; day: number; started: boolean }) {
  const [goal, setGoal] = useState<QuranGoal | null>(null);
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState(0);

  useEffect(() => {
    loadQuranGoal(supabase, year).then(setGoal).catch(() => setGoal(null));
  }, [year]);

  if (!goal) return null;
  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    try {
      await work();
      setGoal(await loadQuranGoal(supabase, year));
    } catch {
      showAlert(tr('Could not save'), tr('Check your connection and try again.'));
    } finally {
      setBusy(false);
    }
  };
  const total = goal.khatmas * QURAN_PAGES;
  const left = Math.max(0, total - goal.pages);
  const each = Math.ceil(left / (Math.max(1, started ? 31 - day : 30) * goal.people));

  return (
    <Card style={{ gap: 10 }}>
      <T size={16} weight="bold">
        {tr('Family Quran goal')}
      </T>
      {!goal.khatmas ? (
        <>
          <T size={13.5} color={colors.muted}>
            {tr('How many times will your family finish the Quran together?')}
          </T>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {KHATMA_CHOICES.map((k) => (
              <Button key={k} label={k === 1 ? tr('1 time') : tr('{0} times', [k])} variant="secondary" disabled={busy} style={{ flex: 1 }} onPress={() => run(() => setQuranGoal(supabase, year, k))} />
            ))}
          </View>
        </>
      ) : (
        <>
          <T size={19} weight="extrabold">
            {tr('{0} of {1} pages', [goal.pages, total])}
          </T>
          <View style={{ height: 12, borderRadius: 6, backgroundColor: colors.tint, overflow: 'hidden' }}>
            <View style={{ height: 12, width: `${Math.min(100, (goal.pages / total) * 100)}%`, backgroundColor: colors.walnut }} />
          </View>
          <T size={13.5} color={colors.muted}>
            {left ? tr('About {0} pages a day for each person', [each]) : tr('Your family reached its goal. May Allah accept it.')}
          </T>
          {started ? (
            <>
              <T size={14} weight="bold">
                {tr('I read')}
              </T>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {PAGE_STEPS.map((n) => (
                  <Button key={n} label={`+${n}`} variant="secondary" disabled={busy} style={{ flex: 1 }} onPress={() => run(async () => { await addQuranPages(supabase, year, day, n); setLast(n); })} />
                ))}
              </View>
              {last > 0 ? (
                <Pressable accessibilityRole="button" disabled={busy} style={{ minHeight: 44, justifyContent: 'center' }} onPress={() => run(async () => { await addQuranPages(supabase, year, day, -last); setLast(0); })}>
                  <T size={14} weight="bold" color={colors.walnut}>
                    {tr('Undo')}
                  </T>
                </Pressable>
              ) : null}
            </>
          ) : (
            <T size={13.5} color={colors.muted}>
              {tr('Pages are counted from the first day of Ramadan.')}
            </T>
          )}
          <Pressable accessibilityRole="button" disabled={busy} style={{ minHeight: 44, justifyContent: 'center' }} onPress={() => run(() => setQuranGoal(supabase, year, 0))}>
            <T size={14} weight="bold" color={colors.walnut}>
              {tr('Change the goal')}
            </T>
          </Pressable>
        </>
      )}
    </Card>
  );
}

/** How far Eid is, and a short list so it does not arrive all at once. */
export function EidCard({ year, day, started, start }: { year: number; day: number; started: boolean; start: string }) {
  const key = `firdam.ramadan-eid.${year}`;
  const [done, setDone] = useState<string[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(key)
      .then((v) => setDone(JSON.parse(v ?? '[]') as string[]))
      .catch(() => {});
  }, [key]);

  const toggle = (id: string) => {
    const next = done.includes(id) ? done.filter((x) => x !== id) : [...done, id];
    setDone(next);
    AsyncStorage.setItem(key, JSON.stringify(next)).catch(() => {});
  };
  const eid = new Date(`${start}T12:00:00`);
  eid.setDate(eid.getDate() + 30);

  return (
    <Card style={{ gap: 8 }}>
      <T size={16} weight="bold">
        {started ? tr('Eid al-Fitr in about {0} days', [Math.max(1, 31 - day)]) : tr('Eid al-Fitr: around {0}', [eid.toLocaleDateString(locale(), { day: 'numeric', month: 'long' })])}
      </T>
      <T size={13.5} color={colors.muted}>
        {tr('The day depends on the moon sighting.')}
      </T>
      <Pressable accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }} onPress={() => setOpen(!open)}>
        <T size={14} weight="bold" color={colors.walnut}>
          {tr('Get ready for Eid ({0} of {1})', [done.length, EID_LIST.length])}
        </T>
      </Pressable>
      {open
        ? EID_LIST.map((x) => (
            <Pressable key={x.id} accessibilityRole="checkbox" accessibilityState={{ checked: done.includes(x.id) }} onPress={() => toggle(x.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 }}>
              <View style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: colors.walnut, backgroundColor: done.includes(x.id) ? colors.walnut : 'transparent' }} />
              <T size={14} style={{ flex: 1 }}>
                {tr(x.title)}
              </T>
            </Pressable>
          ))
        : null}
    </Card>
  );
}
