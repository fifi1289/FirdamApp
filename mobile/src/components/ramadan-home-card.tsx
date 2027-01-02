import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/art';
import { T } from '@/components/ui';
import { tr } from '@/lib/i18n';
import { ramadanStartFor } from '@/shared/ramadan-plan';
import { colors } from '@/theme';

/** Ramadan, first and big on Home: how far it is, and the way in. */
export function RamadanHomeCard({ now }: { now: Date }) {
  const ramadan = ramadanStartFor(now);
  if (!ramadan) return null;
  const days = Math.round((new Date(`${ramadan.start}T12:00:00`).getTime() - new Date(now).setHours(12, 0, 0, 0)) / 86_400_000);
  const small = { flex: 1, borderWidth: 1, borderColor: colors.white, borderRadius: 16, paddingVertical: 11, alignItems: 'center' as const };
  return (
    <View style={{ backgroundColor: colors.walnut, borderRadius: 26, padding: 22, gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Icon name="fasting" size={32} color={colors.white} />
        <T size={32} weight="extrabold" color={colors.white}>
          {tr('Ramadan')}
        </T>
      </View>
      <T size={17} weight="semibold" color={colors.white}>
        {days > 0 ? tr('Days until Ramadan: {0}', [days]) : tr('Day {0}', [1 - days])}
      </T>
      <T size={13.5} color={colors.white}>
        {tr('Prayer, Quran, work, children and food, hour by hour.')}
      </T>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/ramadan-meals?tab=today')}
        style={({ pressed }) => [{ backgroundColor: colors.white, borderRadius: 16, paddingVertical: 14, alignItems: 'center', marginTop: 6 }, pressed && { opacity: 0.9 }]}
      >
        <T size={16} weight="bold">
          {tr('Our Ramadan day')}
        </T>
      </Pressable>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Pressable accessibilityRole="button" onPress={() => router.push('/quran')} style={small}>
          <T size={14} weight="bold" color={colors.white}>
            {tr('Quran & duas')}
          </T>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => router.push('/ramadan-shopping')} style={small}>
          <T size={14} weight="bold" color={colors.white}>
            {tr('Ramadan shopping')}
          </T>
        </Pressable>
      </View>
    </View>
  );
}
