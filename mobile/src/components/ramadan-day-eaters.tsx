import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { SetupGlyph } from '@/components/ramadan-setup';
import { Card, T } from '@/components/ui';
import { tr } from '@/lib/i18n';
import type { DayEaters } from '@/shared/ramadan-setup';
import { colors } from '@/theme';

const GROUPS = [
  { count: 'children', all: 'childrenAll', label: 'Child', icon: 'backpack' },
  { count: 'adults', all: 'adultsAll', label: 'Adult', icon: 'soup' },
] as const;

/** Who at home eats during the day: how many, and all Ramadan or some days. No names, no reason. */
export function RamadanDayEaters({ value, onChange }: { value: DayEaters; onChange: (v: DayEaters) => void }) {
  const [open, setOpen] = useState(false);
  const total = value.adults + value.children;
  return (
    <Card style={{ gap: 12 }}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={styles.head}>
        <T size={15.5} weight="bold" style={{ flex: 1 }}>
          {tr('Is anyone eating during the day?')}
        </T>
        <T size={15} weight="bold" color={colors.walnut}>
          {total > 0 ? `${total}  ` : ''}
          {open ? '▴' : '▾'}
        </T>
      </Pressable>
      {open ? (
        <>
          <T size={13.5} color={colors.muted}>
            {tr('A child, an elderly person, someone who is ill…')}
          </T>
          {GROUPS.map((g) => {
            const n = value[g.count];
            const label = tr(g.label);
            const step = (by: number) => onChange({ ...value, [g.count]: Math.min(30, Math.max(0, n + by)) });
            return (
              <View key={g.count} style={{ gap: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <SetupGlyph icon={g.icon} size={22} />
                  <T size={15} weight="semibold" style={{ flex: 1 }}>
                    {label}
                  </T>
                  <Pressable accessibilityRole="button" accessibilityLabel={tr('Fewer: {0}', [label])} disabled={n === 0} onPress={() => step(-1)} style={[styles.round, n === 0 && { opacity: 0.4 }]}>
                    <T size={18} weight="bold">
                      −
                    </T>
                  </Pressable>
                  <T size={16} weight="bold" style={{ width: 26, textAlign: 'center' }}>
                    {n}
                  </T>
                  <Pressable accessibilityRole="button" accessibilityLabel={tr('More: {0}', [label])} disabled={n >= 30} onPress={() => step(1)} style={styles.round}>
                    <T size={18} weight="bold">
                      +
                    </T>
                  </Pressable>
                </View>
                {n > 0 ? (
                  <>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      {[true, false].map((all) => {
                        const on = value[g.all] === all;
                        return (
                          <Pressable key={String(all)} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => onChange({ ...value, [g.all]: all })} style={[styles.choice, on && styles.choiceOn]}>
                            <T size={14} weight="bold" color={on ? colors.white : colors.espresso}>
                              {all ? tr('All Ramadan') : tr('Some days')}
                            </T>
                          </Pressable>
                        );
                      })}
                    </View>
                    <T size={12.5} color={colors.muted}>
                      {value[g.all] ? tr('Their breakfast and lunch are in the plan and the shopping list.') : tr('On the day, tap “Someone is eating today”.')}
                    </T>
                  </>
                ) : null}
              </View>
            );
          })}
        </>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 30 },
  round: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  choice: { flex: 1, minHeight: 44, borderWidth: 1, borderColor: colors.line, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  choiceOn: { backgroundColor: colors.walnut, borderColor: colors.walnut },
});
