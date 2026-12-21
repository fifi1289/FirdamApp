import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/art';
import { showAlert } from '@/components/firdam-alert';
import { openMeal } from '@/components/kitchen-plan';
import { T } from '@/components/ui';
import { tr } from '@/lib/i18n';
import { useKitchen } from '@/lib/kitchen-store';
import { useLittleOnes } from '@/lib/little-plates';
import { ageLabel, littleChanges } from '@/shared/little-plates-core';
import { mealForNow, type MockMeal } from '@/shared/plan-core';
import { colors } from '@/theme';

/**
 * The Meal plan tab's own tools: four feature tiles above the week (Today in the kitchen,
 * Cook with what I have, Guests, Lunchboxes coming soon) and Little Plates below it.
 */
export function KitchenHome({ part }: { part: 'top' | 'bottom' }) {
  const k = useKitchen();
  // The little one's next plate: the meal that fits the time of day (tomorrow's breakfast late at night).
  const pick = mealForNow({ days: [...(k.week?.plan.days ?? []), ...(k.nextWeek?.plan.days ?? [])] });

  if (part === 'top') {
    const tile = (icon: IconName, title: string, sub: string, bg: string, ink: string, onPress: () => void, soon = false) => (
      <Pressable key={title} accessibilityRole="button" accessibilityLabel={soon ? `${tr(title)}, ${tr('Coming soon')}` : tr(title)} onPress={onPress} style={({ pressed }) => [styles.tile, { backgroundColor: bg }, pressed && { opacity: 0.9 }]}>
        <Icon name={icon} size={24} color={ink} />
        <T weight="extrabold" size={15} color={ink} style={{ marginTop: 8 }}>
          {tr(title)}
        </T>
        <T size={12.5} color={ink} style={{ opacity: soon ? 1 : 0.85 }}>
          {soon ? tr('Coming soon') : tr(sub)}
        </T>
      </Pressable>
    );
    return (
      <View style={styles.grid}>
        {tile('today', 'Today in the kitchen', 'What to prepare, and when', '#F1E6DA', '#4A2F24', () => router.push('/today-plan'))}
        {tile('basket', 'Cook with what I have', '3 ideas from your kitchen', '#E4EBDD', '#2C4224', () => router.push('/cook-guide'))}
        {tile('users', 'Guests', 'A menu and a plan', '#E8E1EE', '#3B2D4A', () => router.push('/guests'))}
        {tile('bag', 'Lunchboxes', '', '#EDEAE6', '#5E5048', () => showAlert(tr('Lunchboxes are coming soon'), tr('Lunchboxes for grown-ups and children are on their way.')), true)}
      </View>
    );
  }
  return <LittlePlatesCard dinner={pick ? { meal: pick.meal, when: pick.when, open: () => openMeal(pick.meal, pick.date, true) } : null} />;
}

/** Little Plates: the little one's plate for tonight's dinner (or the next meal of the day). */
function LittlePlatesCard({ dinner }: { dinner: { meal: MockMeal; when: string; open: () => void } | null }) {
  const ones = useLittleOnes();
  const eating = ones.filter((o) => o.stage);
  const youngest = eating[0];
  // Only for families with a little one; the others never see it.
  if (!ones.length) return null;
  if (!ones.length) {
    return (
      <Pressable accessibilityRole="button" onPress={() => router.push('/family')} style={({ pressed }) => [styles.soon, pressed && { opacity: 0.9 }]}>
        <View style={styles.soonIcon}>
          <Icon name="family" size={20} color={colors.amberText} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T size={14} weight="bold">
            {tr('Little Plates')}
          </T>
          <T size={12.5} color={colors.muted}>
            {tr('Add a little one’s birth date in Family to see baby and toddler versions of your meals.')}
          </T>
        </View>
        <Icon name="chevron" size={16} color={colors.walnut} />
      </Pressable>
    );
  }
  const names = eating.map((o) => o.name).join(', ');
  const changes = youngest?.stage && dinner ? littleChanges(dinner.meal.ingredients.map((i) => i.name), youngest.stage).filter((c) => c.action !== 'allergen') : [];
  const title = !youngest
    ? tr('Milk only for now')
    : dinner
      ? dinner.when === 'tomorrow'
        ? tr('{0}’s plate tomorrow', [names])
        : dinner.when === 'dinner'
          ? tr('{0}’s plate tonight', [names])
          : tr('{0}’s plate today', [names])
      : tr('{0}’s plates', [names]);
  const sub = !youngest
    ? tr('{0} is under 6 months: milk only for now. Baby versions start at about 6 months.', [ones.map((o) => o.name).join(', ')])
    : !dinner
      ? tr('Open any meal to see its baby or toddler version.')
      : changes.length === 1
        ? tr('{0}: 1 change. {1}', [tr(dinner.meal.name), tr(changes[0].text)])
        : changes.length
          ? tr('{0}: {1} changes, starting with: {2}', [tr(dinner.meal.name), changes.length, tr(changes[0].text)])
          : tr('{0} is ready for little ones. Just adjust the texture.', [tr(dinner.meal.name)]);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={youngest && dinner ? dinner.open : youngest ? () => onOpenPlan() : () => router.push('/family')}
      style={({ pressed }) => [styles.little, pressed && { opacity: 0.92 }]}
    >
      <T size={12} weight="bold" color={colors.amberText} style={{ letterSpacing: 0.5 }}>
        {youngest ? tr('LITTLE PLATES · {0}', [`${names.toUpperCase()}, ${ageLabel(youngest.months).toUpperCase()}`]) : tr('LITTLE PLATES')}
      </T>
      <T size={17} weight="extrabold" color="#4A3416">
        {title}
      </T>
      <T size={13} color="#6B4A1E" numberOfLines={3} style={{ lineHeight: 18 }}>
        {sub}
      </T>
      {youngest && dinner ? (
        <View style={styles.littleBtn}>
          <T size={13} weight="bold" color={colors.linen}>
            {tr('See {0}’s plate', [eating[0].name])}
          </T>
        </View>
      ) : null}
    </Pressable>
  );
}

const onOpenPlan = () => router.push({ pathname: '/kitchen', params: { section: 'plan' } });

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { width: '48.4%', minHeight: 116, borderRadius: 20, padding: 14 },
  todayLink: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.line, borderRadius: 20, padding: 14 },
  dinner: { backgroundColor: colors.espresso, borderRadius: 24, padding: 18, gap: 12, overflow: 'hidden' },
  star: { position: 'absolute', right: -40, top: -40, opacity: 0.3 },
  lunch: { backgroundColor: colors.sageTint, borderRadius: 24, padding: 18, flexDirection: 'row', gap: 14, alignItems: 'center' },
  lunchBtn: { alignSelf: 'flex-start', marginTop: 4, backgroundColor: colors.sageDark, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 9 },
  bento: { width: 96, height: 80, borderRadius: 16, backgroundColor: colors.card, borderWidth: 3, borderColor: colors.sage, padding: 5, flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  cell: { width: '46%', flexGrow: 1, height: '44%', borderRadius: 7 },
  tileIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  little: { backgroundColor: colors.amberTint, borderRadius: 24, padding: 18, gap: 6 },
  littleBtn: { alignSelf: 'flex-start', marginTop: 6, backgroundColor: colors.amberText, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 9 },
  slot: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 },
  slotEmpty: { width: 44, height: 44, borderRadius: 12, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.goldText, alignItems: 'center', justifyContent: 'center' },
  soon: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 18, padding: 14 },
  soonIcon: { width: 40, height: 40, borderRadius: 14, backgroundColor: colors.amberTint, alignItems: 'center', justifyContent: 'center' },
});
