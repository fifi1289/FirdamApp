import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Card, T } from '@/components/ui';
import { showAlert } from '@/components/firdam-alert';
import { supabase } from '@/lib/supabase';
import { tr } from '@/lib/i18n';
import { loadRamadanNights, nightsInARow, setRamadanNight } from '@/shared/ramadan-nights';
import { colors } from '@/theme';

/**
 * "30 nights in the kitchen", the same as on firdam.com: one dot per night of
 * Ramadan, filled when the family cooked their planned iftar. No pop-ups.
 */
export function RamadanNightsCard({ dates, today, started }: { dates: string[]; today: string; started: boolean }) {
  const [done, setDone] = useState<Set<string> | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    loadRamadanNights(supabase, dates)
      .then(setDone)
      .catch(() => setDone(new Set()));
  }, [dates]);

  const tonight = !!done?.has(today);
  const toggle = async () => {
    if (!done || !started) return;
    setBusy(true);
    try {
      await setRamadanNight(supabase, today, !tonight);
      const next = new Set(done);
      if (tonight) next.delete(today);
      else next.add(today);
      setDone(next);
    } catch (e) {
      showAlert(tr('Could not save'), e instanceof Error ? e.message : tr('Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  const count = done ? dates.filter((d) => done.has(d)).length : 0;
  const row = done ? nightsInARow(dates, done, today) : 0;

  return (
    <Card style={styles.card}>
      <View style={styles.head}>
        <T weight="extrabold" size={16}>
          {tr('30 nights in the kitchen')}
        </T>
        <T weight="bold" size={14} color={colors.walnut}>
          {tr('{0} of {1} nights', [count, dates.length])}
        </T>
      </View>
      <T size={13} color={colors.muted}>
        {started ? (row > 1 ? tr('{0} nights in a row. Keep going.', [row]) : tr('Tick each night you cook your planned iftar.')) : tr('Starts on the first night of Ramadan: tick each night you cook your planned iftar.')}
      </T>
      <View style={styles.dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {dates.map((d) => (
          <View key={d} style={[styles.dot, done?.has(d) ? styles.dotDone : d === today && started ? styles.dotToday : null]} />
        ))}
      </View>
      <Button label={tonight ? tr('Done for tonight') : tr('We cooked tonight’s iftar')} variant={tonight ? 'secondary' : 'primary'} onPress={toggle} busy={busy} disabled={!started || !done} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 10, marginTop: 4 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 6 },
  dots: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.tint },
  dotDone: { backgroundColor: colors.walnut, borderColor: colors.walnut },
  dotToday: { borderColor: colors.walnut, backgroundColor: colors.card },
});
