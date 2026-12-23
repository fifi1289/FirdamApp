import { router, type Href } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { HomeButton } from '@/components/screen';
import { Card, T } from '@/components/ui';
import { parseISODate } from '@/shared/calendar-core';
import { nextRamadan } from '@/shared/makeup-core';
import { RamadanSummary, SetupGlyph, useRamadanSettings } from '@/components/ramadan-setup';
import type { SetupIcon } from '@/shared/ramadan-setup';
import { colors } from '@/theme';
import { locale, tr } from '@/lib/i18n';

const LINKS: { to: Href; title: string; sub: string; icon: SetupIcon }[] = [
  { to: '/ramadan-meals?tab=today', title: 'Today', sub: 'Before maghrib and suhoor', icon: 'alarm' },
  { to: '/ramadan-meals?tab=plan', title: 'Iftar and suhoor', sub: 'Your 30-day plan', icon: 'utensils' },
  { to: '/ramadan-guests', title: 'Iftar guests', sub: 'Hosting, or invited', icon: 'gift' },
  { to: '/ramadan-shopping', title: 'Ramadan shopping', sub: 'Ready before day 1', icon: 'bag' },
  { to: '/quran', title: 'Quran & duas', sub: 'Your goal for the month', icon: 'book' },
];

/** Ramadan: the countdown, your answers (or "Set up your Ramadan"), then Today, the plan, shopping and Quran as icon tiles. */
export default function Ramadan() {
  const next = nextRamadan();
  const { settings } = useRamadanSettings();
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
        {settings === undefined ? null : settings ? (
          <RamadanSummary s={settings} onEdit={() => router.push('/ramadan-meals?setup=1')} />
        ) : (
          <Pressable accessibilityRole="button" onPress={() => router.push('/ramadan-meals?setup=1')} style={styles.setup}>
            <View style={styles.setupIcon}>
              <SetupGlyph icon="moon" size={28} color={colors.white} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <T weight="extrabold" size={16}>
                {tr('Set up your Ramadan')}
              </T>
              <T size={13} color={colors.muted}>
                {tr('Cuisines, who is fasting, when you cook and health needs: a few taps.')}
              </T>
            </View>
          </Pressable>
        )}
        <View style={styles.grid}>
          {LINKS.map((l) => (
            <Pressable key={l.title} accessibilityRole="button" onPress={() => router.push(l.to)} style={styles.tile}>
              <View style={styles.tileIcon}>
                <SetupGlyph icon={l.icon} size={28} color={colors.walnut} />
              </View>
              <T weight="extrabold" size={15} style={{ textAlign: 'center' }}>
                {tr(l.title)}
              </T>
              <T size={12} color={colors.muted} style={{ textAlign: 'center' }}>
                {tr(l.sub)}
              </T>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { width: '48%', flexGrow: 1, alignItems: 'center', gap: 6, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 18, padding: 14 },
  tileIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' },
  setup: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.tint, borderWidth: 2, borderStyle: 'dashed', borderColor: colors.walnut, borderRadius: 18, padding: 14 },
  setupIcon: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.espresso, alignItems: 'center', justifyContent: 'center' },
  screen: { flex: 1, backgroundColor: colors.linen },
  content: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 40, gap: 14 },
});
