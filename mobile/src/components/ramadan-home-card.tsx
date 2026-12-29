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
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push('/ramadan-meals')}
      style={({ pressed }) => [{ backgroundColor: colors.walnut, borderRadius: 26, padding: 22, gap: 12 }, pressed && { opacity: 0.9 }]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Icon name="fasting" size={32} color={colors.white} />
        <T size={32} weight="extrabold" color={colors.white}>
          {tr('Ramadan')}
        </T>
      </View>
      <T size={17} weight="semibold" color={colors.white}>
        {days > 0 ? tr('Days until Ramadan: {0}', [days]) : tr('Day {0}', [1 - days])}
      </T>
      <View style={{ backgroundColor: colors.white, borderRadius: 16, paddingVertical: 14, alignItems: 'center', marginTop: 6 }}>
        <T size={16} weight="bold">
          {days > 0 ? tr('Choose your recipes') : tr('See today')}
        </T>
      </View>
    </Pressable>
  );
}
