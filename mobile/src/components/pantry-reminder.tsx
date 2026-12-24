import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { showAlert } from '@/components/firdam-alert';
import { SetupGlyph } from '@/components/ramadan-setup';
import { T } from '@/components/ui';
import { tr } from '@/lib/i18n';
import { colors } from '@/theme';

/**
 * Before shopping: a reminder to add what the family already has, so it comes off the
 * list. Scanning a receipt is Firdam Family only.
 */
export function PantryReminder({ count, paid }: { count: number; paid: boolean }) {
  return (
    <View style={styles.box}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <SetupGlyph icon="bag" size={20} />
        <T size={15} weight="extrabold" style={{ flex: 1 }}>
          {tr('Before you shop: is your pantry up to date?')}
        </T>
      </View>
      <T size={13.5} color={colors.muted} style={{ lineHeight: 19 }}>
        {count
          ? tr('Your pantry has {0} items. Add anything else you already have, so it comes off your list.', [count])
          : tr('Your pantry is empty, so everything goes on your list. Add what you already have first.')}
      </T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Pressable accessibilityRole="button" onPress={() => router.push('/kitchen?section=pantry')} style={[styles.btn, styles.btnOn]}>
          <SetupGlyph icon="house" size={16} color={colors.white} />
          <T size={13.5} weight="bold" color={colors.white}>
            {tr('Add to my pantry')}
          </T>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            paid
              ? router.push('/kitchen?section=pantry')
              : showAlert(tr('Scan receipts with Firdam Family'), tr('Firdam Family reads your receipts and puts the food in your pantry, up to 30 a month. On the free plan, add food with quick add.'))
          }
          style={styles.btn}
        >
          <SetupGlyph icon="receipt" size={16} />
          <T size={13.5} weight="bold">
            {tr('Scan a receipt')}
          </T>
          {!paid ? (
            <T size={11.5} color={colors.muted}>
              {tr('Firdam Family')}
            </T>
          ) : null}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 10, borderWidth: 2, borderColor: colors.sand, backgroundColor: colors.tint, borderRadius: 18, padding: 14 },
  btn: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.card, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  btnOn: { backgroundColor: colors.espresso, borderColor: colors.espresso },
});
