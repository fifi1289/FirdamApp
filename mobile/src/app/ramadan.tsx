import { router, type Href } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { HomeButton } from '@/components/screen';
import { Card, T } from '@/components/ui';
import { parseISODate } from '@/shared/calendar-core';
import { nextRamadan } from '@/shared/makeup-core';
import { colors } from '@/theme';
import { locale, tr } from '@/lib/i18n';

const LINKS: { to: Href; title: string; sub: string }[] = [
  { to: '/ramadan-meals', title: 'Iftar and suhoor', sub: 'Your 30-day plan, around fajr and maghrib' },
  { to: '/ramadan-shopping', title: 'Ramadan shopping', sub: 'Everything for the month, ready before day 1' },
  { to: '/quran', title: 'Quran & duas', sub: 'Your Quran goal and daily duas' },
];

/** Ramadan: the countdown, then iftar and suhoor, Ramadan shopping and Quran & duas one tap away. */
export default function Ramadan() {
  const next = nextRamadan();
  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={{ alignSelf: 'flex-start' }}>
          <HomeButton />
        </View>
        <T weight="extrabold" size={30} style={{ letterSpacing: -0.6 }} accessibilityRole="header">
          {tr('Ramadan')}
        </T>
        <T size={14.5} color={colors.muted} style={{ lineHeight: 21 }}>
          {tr('Iftar and suhoor, Ramadan shopping, and your Quran goal for the month.')}
        </T>
        {next ? (
          <Card style={{ gap: 4, backgroundColor: colors.espresso, borderColor: colors.espresso }}>
            <T size={12.5} weight="bold" color={colors.gold} style={{ letterSpacing: 0.4 }}>
              {tr('RAMADAN {0}', [next.year])}
            </T>
            <T size={26} weight="extrabold" color={colors.white}>
              {next.daysAway === 1 ? tr('In 1 day') : tr('In {0} days', [next.daysAway])}
            </T>
            <T size={13} color={colors.goldText}>
              {tr('Around {0}, depending on the moon sighting', [parseISODate(next.start).toLocaleDateString(locale(), { weekday: 'long', month: 'long', day: 'numeric' })])}
            </T>
          </Card>
        ) : null}
        {LINKS.map((l) => (
          <Pressable key={l.title} accessibilityRole="button" onPress={() => router.push(l.to)} style={styles.linkCard}>
            <View style={{ flex: 1 }}>
              <T weight="bold" size={15.5}>
                {tr(l.title)}
              </T>
              <T size={13} color={colors.muted}>
                {tr(l.sub)}
              </T>
            </View>
            <T size={20} weight="bold" color={colors.muted}>
              ›
            </T>
          </Pressable>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  linkCard: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 18, padding: 14 },
  screen: { flex: 1, backgroundColor: colors.linen },
  content: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 40, gap: 14 },
});
