import { router, type Href } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/art';
import { WOMEN_NETWORK_OPEN } from '@/shared/women-network';
import { openMeal } from '@/components/kitchen-plan';
import { Badge, Photo } from '@/components/kitchen-ui';
import { TabScreen } from '@/components/screen';
import { Button, Card, T } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { formatDateISO, mealImage, useFreshMealPhotos } from '@/lib/kitchen';
import { useKitchen } from '@/lib/kitchen-store';
import { markSetupDone, setupDone } from '@/lib/setup';
import { formatPortions } from '@/shared/pantry-portions';
import { PRAYERS, formatCountdown, formatTime, nextPrayer, useNow, usePrayerSettings } from '@/lib/prayer';
import { mealForNow, mealForNowLabel } from '@/shared/plan-core';
import { effectiveExpiry } from '@/shared/kitchen-items';
import { colors } from '@/theme';
import { LanguageButton } from '@/components/language-picker';
import { locale, tr } from '@/lib/i18n';

function todayLabel(now: Date) {
  return now.toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'short' });
}

/** Food at home that should be eaten soon: expired, today, or within 3 days. */
function UseSoonCard() {
  const k = useKitchen();
  const today = new Date(`${formatDateISO(new Date())}T12:00:00`).getTime();
  const soon = k.pantry
    .map((i) => ({ i, e: effectiveExpiry(i) }))
    .filter((x) => x.e.date)
    .map(({ i, e }) => ({ i, estimated: e.estimated, d: Math.round((new Date(`${e.date}T12:00:00`).getTime() - today) / 86_400_000) }))
    .filter((x) => x.d <= 3)
    .sort((a, b) => a.d - b.d);
  if (k.loading || soon.length === 0) return null;
  const expired = soon.filter((x) => x.d < 0 && !x.estimated).length;
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/kitchen', params: { section: 'pantry' } })} style={[styles.warn, expired ? styles.warnRed : null]}>
      <T size={12.5} weight="bold" color={expired ? colors.brickText : '#8A5A16'} style={{ letterSpacing: 0.4 }}>
        {expired ? tr('USE SOON · {0} EXPIRED', [expired]) : tr('USE SOON')}
      </T>
      {soon.slice(0, 4).map(({ i, d, estimated }) => (
        <View key={i.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <T size={15} weight="semibold" style={{ flex: 1 }} numberOfLines={1}>
            {tr(i.name)}
          </T>
          <Badge
            label={estimated && d < 0 ? tr('Check it') : `${estimated ? '≈ ' : ''}${d < 0 ? tr('Expired') : d === 0 ? tr('Today') : d === 1 ? tr('Tomorrow') : tr('{0} days', [d])}`}
            tone={d <= 0 && !estimated ? 'brick' : 'amber'}
          />
        </View>
      ))}
      <T size={12.5} color={colors.muted}>
        {soon.length > 4 ? tr('+ {0} more · ', [soon.length - 4]) : ''}{tr('Tap to see them in your pantry.')}
      </T>
    </Pressable>
  );
}

function TonightCard() {
  const k = useKitchen();
  // The meal that matters now on the family's own clock (tomorrow's breakfast late at night).
  const now = useNow(60000);
  const pick = mealForNow({ days: [...(k.week?.plan.days ?? []), ...(k.nextWeek?.plan.days ?? [])] }, now);
  const meal = pick?.meal;
  const today = pick?.date ?? formatDateISO(now);
  useFreshMealPhotos(meal ? [meal] : undefined);
  const openItems = k.items.filter((i) => !i.checked).length;

  if (k.loading) return null;
  return (
    <>
      {meal ? (
        <Card style={styles.dinner}>
          <Photo uri={mealImage(meal)} size={92} radius={18} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <T size={12} weight="bold" color={colors.walnut} style={{ letterSpacing: 0.4 }}>
              {mealForNowLabel(pick!.when, meal.type)}
            </T>
            <T size={18} weight="bold" numberOfLines={2} style={{ marginTop: 3 }}>
              {tr(meal.name)}
            </T>
            <T size={13} color={colors.muted}>{tr('{0} min · for {1}', [meal.prepTime + meal.cookTime, formatPortions(meal.servings)])}</T>
            <Button label={tr('Start cooking')} onPress={() => openMeal(meal, today)} style={{ height: 36, alignSelf: 'flex-start', marginTop: 8, paddingHorizontal: 14 }} />
          </View>
        </Card>
      ) : (
        <Card style={{ gap: 10 }}>
          <T size={12} weight="bold" color={colors.walnut} style={{ letterSpacing: 0.4 }}>
            {tr('THIS WEEK’S MEALS')}
          </T>
          <T size={15} color="#5F5048">
            {tr('No plan yet. Firdam can plan your week in seconds, sized for your family.')}
          </T>
          <Button label={tr('Plan my week')} onPress={() => router.push({ pathname: '/kitchen', params: { section: 'plan' } })} style={{ height: 44 }} />
        </Card>
      )}
      {openItems ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/kitchen', params: { section: 'shopping' } })}
          style={styles.shopCard}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <T size={12.5} weight="bold" color={colors.sageDark} style={{ letterSpacing: 0.4 }}>
              {tr('SHOPPING LIST')}
            </T>
            <Badge label={tr('{0} to buy', [openItems])} tone="sage" />
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {k.items
              .filter((i) => !i.checked)
              .slice(0, 5)
              .map((i) => (
                <View key={i.id} style={styles.shopItem}>
                  <T size={13} weight="semibold">
                    {tr(i.name)}
                  </T>
                </View>
              ))}
            {openItems > 5 ? (
              <T size={13} color={colors.muted} style={{ alignSelf: 'center' }}>{tr('+{0} more', [openItems - 5])}</T>
            ) : null}
          </View>
          <T size={13.5} weight="bold" color={colors.sageDark}>
            {tr('Open the shopping list ›')}
          </T>
        </Pressable>
      ) : null}
    </>
  );
}

/** The next prayer in one line; opens Prayer. */
function PrayerLine() {
  const { settings } = usePrayerSettings();
  const now = useNow(30000);
  const place = settings?.place ?? null;
  const next = settings && place ? nextPrayer(settings, place, now) : null;
  const info = next ? PRAYERS.find((p) => p.id === next.id) : null;
  const label =
    next && info
      ? `${tr('Next prayer: {0} at {1}', [tr(info.name), formatTime(next.at)])} · ${formatCountdown(next.at.getTime() - now.getTime())}`
      : tr('Set your location to see prayer times.');
  return (
    <Pressable accessibilityRole="button" accessibilityHint={tr('Opens prayer times')} onPress={() => router.push('/prayer')} style={({ pressed }) => [styles.prayer, pressed && { opacity: 0.85 }]}>
      <Icon name="prayer" size={18} color={colors.goldText} />
      <T size={14} weight="semibold" color={colors.linen} numberOfLines={1} style={{ flex: 1 }}>
        {label}
      </T>
      <Icon name="chevron" size={16} color={colors.goldText} />
    </Pressable>
  );
}

const MAIN: { label: string; icon: IconName; section: 'plan' | 'recipes' | 'pantry' }[] = [
  { label: 'Meal plan', icon: 'plate', section: 'plan' },
  { label: 'Recipes', icon: 'recipes', section: 'recipes' },
  { label: 'Pantry', icon: 'pantry', section: 'pantry' },
];

/** The three main things, one tap each. */
function MainShortcuts() {
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      {MAIN.map((m) => (
        <Pressable
          key={m.section}
          accessibilityRole="button"
          accessibilityLabel={tr(m.label)}
          onPress={() => router.push({ pathname: '/kitchen', params: { section: m.section } })}
          style={({ pressed }) => [styles.main, pressed && { opacity: 0.85 }]}
        >
          <View style={styles.mainIcon}>
            <Icon name={m.icon} size={26} color={colors.walnut} />
          </View>
          <T size={14} weight="bold" numberOfLines={1}>
            {tr(m.label)}
          </T>
        </Pressable>
      ))}
    </View>
  );
}

/** Women helping women: the new project, while it gathers sisters. */
function WomenCard() {
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push('/women')} style={({ pressed }) => [styles.women, pressed && { opacity: 0.85 }]}>
      <View style={styles.womenIcon}>
        <Icon name="family" size={24} color={colors.white} />
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <T size={15} weight="bold">
            {tr('Women helping women')}
          </T>
          <View style={styles.soon}>
            <T size={11} weight="extrabold" color={colors.espresso}>
              {tr('Coming soon')}
            </T>
          </View>
        </View>
        <T size={13} color={colors.muted}>
          {tr('Looking for work, or need help with your business? Join the list.')}
        </T>
      </View>
      <Icon name="chevron" size={18} color={colors.walnut} />
    </Pressable>
  );
}

const OTHER: { label: string; icon: IconName; to: Href }[] = [
  { label: 'Prayer', icon: 'prayer', to: '/prayer' },
  { label: 'Ramadan', icon: 'fasting', to: '/ramadan' },
  { label: 'Fasting', icon: 'sunrise', to: '/fasting' },
  { label: 'Zakat', icon: 'money', to: '/finance?tab=zakat&only=1' },
  { label: 'Family', icon: 'family', to: '/family' },
  { label: 'Learning', icon: 'learning', to: '/learning' },
];

/** The other sections, shown directly: until Ramadan Firdam has few enough to need no "More". */
function OtherShortcuts() {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {OTHER.map((m) => (
        <Pressable
          key={m.label}
          accessibilityRole="button"
          accessibilityLabel={tr(m.label)}
          onPress={() => router.push(m.to)}
          style={({ pressed }) => [styles.main, { paddingVertical: 12, flexBasis: '30%', flexGrow: 1 }, pressed && { opacity: 0.85 }]}
        >
          <View style={[styles.mainIcon, { width: 42, height: 42 }]}>
            <Icon name={m.icon} size={22} color={colors.walnut} />
          </View>
          <T size={12.5} weight="bold" numberOfLines={1}>
            {tr(m.label)}
          </T>
        </Pressable>
      ))}
    </View>
  );
}

/** Opens Notifications: every reminder Firdam sends, in one place. */
function BellButton() {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={tr('Notifications')} onPress={() => router.push('/notifications')} hitSlop={8} style={styles.bell}>
      <Icon name="bell" size={22} color={colors.walnut} />
    </Pressable>
  );
}

export default function Today() {
  // First-time setup for new families; people who already set a location skip it.
  const { settings: prayerSettings } = usePrayerSettings();
  useEffect(() => {
    if (!prayerSettings) return;
    setupDone().then((done) => {
      if (done) return;
      if (prayerSettings.place) markSetupDone();
      else router.push('/setup');
    });
  }, [prayerSettings]);
  const { firstName } = useAuth();
  const now = useNow(60000);
  return (
    <TabScreen home action={<View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><LanguageButton /><BellButton /></View>} title={todayLabel(now)} subtitle={tr('Assalamu alaikum{0}', [firstName ? `, ${firstName}` : ''])}>
      <PrayerLine />
      <TonightCard />
      <MainShortcuts />
      <UseSoonCard />
      {WOMEN_NETWORK_OPEN ? <WomenCard /> : null}
      <OtherShortcuts />
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  prayer: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.espresso, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 14 },
  main: { flex: 1, alignItems: 'center', gap: 8, paddingVertical: 16, borderRadius: 20, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  women: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 20, backgroundColor: colors.tint, borderWidth: 1, borderColor: colors.line },
  womenIcon: { width: 46, height: 46, borderRadius: 14, backgroundColor: colors.walnut, alignItems: 'center', justifyContent: 'center' },
  soon: { backgroundColor: colors.gold, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  mainIcon: { width: 52, height: 52, borderRadius: 16, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' },
  more: { width: 84, alignItems: 'center', gap: 6, paddingVertical: 10, paddingHorizontal: 4, borderRadius: 18, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  moreEdit: { borderStyle: 'dashed', borderColor: colors.sand },
  moreIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' },
  all: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 18, paddingVertical: 14, paddingHorizontal: 16 },
  bell: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  shopCard: { gap: 10, backgroundColor: '#EEF4EA', borderWidth: 1, borderColor: '#CFE0C6', borderRadius: 20, padding: 16 },
  shopItem: { backgroundColor: colors.card, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1, borderColor: '#CFE0C6' },
  soonDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.gold },
  warn: { gap: 8, backgroundColor: '#FFF4E0', borderWidth: 1, borderColor: '#F0D29A', borderRadius: 20, padding: 16 },
  warnRed: { backgroundColor: '#FCEAE6', borderColor: '#EDB9AE' },
  dinner: { flexDirection: 'row', gap: 14, alignItems: 'center', padding: 14 },
  shopping: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 20, padding: 16 },
});
