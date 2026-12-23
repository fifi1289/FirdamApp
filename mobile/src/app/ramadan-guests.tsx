import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, Linking, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/art';
import { showAlert } from '@/components/firdam-alert';
import { Photo } from '@/components/kitchen-ui';
import { SetupGlyph } from '@/components/ramadan-setup';
import { Button, Card, T } from '@/components/ui';
import { getCurrency } from '@/lib/finance';
import { addShoppingItems, loadRecipes, shoppingForPlan, type RecipeRow } from '@/lib/kitchen';
import { refreshShopping, useKitchen } from '@/lib/kitchen-store';
import { supabase } from '@/lib/supabase';
import { tr } from '@/lib/i18n';
import { minutesOf } from '@/shared/plan-core';
import { ramadanFlags, type RamadanFlags } from '@/shared/ramadan-plan';
import { BRING, BRING_TO_BUY, bringAsPlan, bringPool, bringStart, type BringKind } from '@/shared/ramadan-guests';
import { RAMADAN_CATEGORIES, ramadanPhoto } from '@/shared/ramadan-shopping';
import { AFFILIATE_NOTE, amazonToolUrl } from '@/shared/shop-links';
import { colors } from '@/theme';

const isoOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const to12 = (hm: string) => {
  const [h, m] = hm.split(':').map(Number);
  return new Date(2000, 0, 1, h!, m!).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
};

/** Iftar guests: we're hosting (the Guests planner, set to iftar), or we're invited (what to bring). */
export default function RamadanGuests() {
  const k = useKitchen();
  const [invited, setInvited] = useState(false);
  const [kind, setKind] = useState<BringKind>('dessert');
  const [people, setPeople] = useState(10);
  const [leave, setLeave] = useState('17:00');
  const [recipes, setRecipes] = useState<RecipeRow[] | null>(null);
  const [flags, setFlags] = useState<RamadanFlags | null>(null);
  const [currency, setCurrency] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    getCurrency().then(setCurrency).catch(() => {});
  }, []);
  useEffect(() => {
    if (!invited || recipes) return;
    loadRecipes().then(setRecipes).catch(() => setRecipes([]));
    const rpc = supabase.rpc as unknown as (fn: string) => Promise<{ data: unknown }>;
    rpc
      .call(supabase, 'ramadan_recipe_flags')
      .then(({ data }) => setFlags(ramadanFlags((data ?? []) as Parameters<typeof ramadanFlags>[0])))
      .catch(() => setFlags(ramadanFlags([])));
  }, [invited, recipes]);

  const family = useMemo(
    () => ({ allergies: k.prefs?.allergies ?? [], diets: k.prefs?.dietaryPreferences ?? [], cuisines: Array.from(new Set(Object.values(k.prefs?.cuisinePreferences ?? {}).flat())) }),
    [k.prefs]
  );
  const ideas = useMemo(() => (recipes && flags ? bringPool(kind, recipes, flags, family).slice(0, 6) : []), [kind, recipes, flags, family]);
  const toBuy = useMemo(
    () =>
      RAMADAN_CATEGORIES.flatMap((c) => c.items)
        .filter((i) => BRING_TO_BUY.includes(i.name))
        .map((i) => ({ ...i, image: ramadanPhoto(i), ...amazonToolUrl(i.query, currency) })),
    [currency]
  );

  const add = async (r: RecipeRow) => {
    if (!k.listId) return;
    setBusy(r.id);
    try {
      const date = isoOf(new Date());
      const needs = shoppingForPlan(bringAsPlan(r, people, date), k.pantry, date, k.items);
      const added = await addShoppingItems(k.listId, needs.map((n) => ({ ...n, fromMealPlan: true })), k.items);
      await refreshShopping();
      showAlert(added ? tr('Updated {0} item{1}', [added, added === 1 ? '' : 's']) : tr('Nothing to add'), added ? tr('Find them in Shopping.') : tr('Your pantry and list already cover it.'));
    } catch (e) {
      showAlert(tr('Could not update the list'), e instanceof Error ? e.message : tr('Please try again.'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Pressable accessibilityRole="button" accessibilityLabel={tr('Back')} hitSlop={8} onPress={() => router.back()} style={styles.back}>
          <Icon name="back" size={22} />
        </Pressable>
        <T weight="extrabold" size={30} style={{ letterSpacing: -0.6 }} accessibilityRole="header">
          {tr('Iftar guests')}
        </T>
        <T size={14.5} color={colors.muted}>
          {tr('Hosting iftar, or invited and bringing something.')}
        </T>

        <View style={styles.grid}>
          <Pressable accessibilityRole="button" onPress={() => router.push('/guests?occasion=iftar')} style={styles.big}>
            <View style={styles.bigIcon}>
              <SetupGlyph icon="plate" size={28} color={colors.walnut} />
            </View>
            <T weight="extrabold" size={15}>
              {tr("We're hosting")}
            </T>
            <T size={12} color={colors.muted} style={{ textAlign: 'center' }}>
              {tr('A menu and the timing for the evening')}
            </T>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityState={{ selected: invited }} onPress={() => setInvited(true)} style={[styles.big, invited && styles.on]}>
            <View style={styles.bigIcon}>
              <SetupGlyph icon="gift" size={28} color={colors.walnut} />
            </View>
            <T weight="extrabold" size={15}>
              {tr("We're invited")}
            </T>
            <T size={12} color={colors.muted} style={{ textAlign: 'center' }}>
              {tr('What to bring, and when to start')}
            </T>
          </Pressable>
        </View>

        {invited ? (
          <>
            <T size={16} weight="extrabold">
              {tr('What will you bring?')}
            </T>
            <View style={styles.grid}>
              {BRING.map((b) => (
                <Pressable key={b.key} accessibilityRole="button" accessibilityState={{ selected: kind === b.key }} onPress={() => setKind(b.key)} style={[styles.tile, kind === b.key && styles.on]}>
                  <View style={[styles.circle, kind === b.key && { backgroundColor: colors.espresso }]}>
                    <SetupGlyph icon={b.icon} color={kind === b.key ? colors.white : colors.espresso} />
                  </View>
                  <T size={13} weight="semibold" style={{ textAlign: 'center' }}>
                    {tr(b.label)}
                  </T>
                </Pressable>
              ))}
            </View>

            {kind === 'buy' ? (
              <>
                <View style={styles.grid}>
                  {toBuy.map((i) => (
                    <Pressable key={i.name} accessibilityRole="link" accessibilityLabel={tr('Buy {0} online', [tr(i.name)])} onPress={() => Linking.openURL(i.url)} style={styles.buy}>
                      <Image source={{ uri: i.image }} style={{ width: '100%', aspectRatio: 1 }} />
                      <T size={13.5} weight="semibold" style={{ textAlign: 'center', padding: 8 }}>
                        {tr(i.name)}
                      </T>
                    </Pressable>
                  ))}
                </View>
                {toBuy.some((i) => i.affiliate) ? (
                  <T size={12} color={colors.muted}>
                    {tr(AFFILIATE_NOTE)}
                  </T>
                ) : null}
              </>
            ) : (
              <>
                <View style={styles.row}>
                  <View style={styles.circle}>
                    <SetupGlyph icon="bowlBig" />
                  </View>
                  <T size={15} weight="semibold" style={{ flex: 1 }}>
                    {tr('People at the iftar')}
                  </T>
                  <Pressable accessibilityRole="button" accessibilityLabel={tr('Fewer')} disabled={people <= 2} onPress={() => setPeople(people - 1)} style={styles.step}>
                    <T size={20} weight="bold">
                      −
                    </T>
                  </Pressable>
                  <T size={18} weight="bold" style={{ width: 28, textAlign: 'center' }}>
                    {people}
                  </T>
                  <Pressable accessibilityRole="button" accessibilityLabel={tr('More')} disabled={people >= 60} onPress={() => setPeople(people + 1)} style={styles.step}>
                    <T size={20} weight="bold">
                      +
                    </T>
                  </Pressable>
                </View>
                <View style={styles.row}>
                  <View style={styles.circle}>
                    <SetupGlyph icon="alarm" />
                  </View>
                  <T size={15} weight="semibold" style={{ flex: 1 }}>
                    {tr('We leave at')}
                  </T>
                  <TextInput
                    value={leave}
                    onChangeText={(v) => /^\d{0,2}:?\d{0,2}$/.test(v) && setLeave(v)}
                    onBlur={() => !/^\d{1,2}:\d{2}$/.test(leave) && setLeave('17:00')}
                    keyboardType="numbers-and-punctuation"
                    accessibilityLabel={tr('We leave at')}
                    style={styles.time}
                  />
                </View>
                {!recipes || !flags ? (
                  <ActivityIndicator color={colors.walnut} />
                ) : (
                  <>
                    <T size={16} weight="extrabold">
                      {tr('Ideas that travel well')}
                    </T>
                    {ideas.map((r) => (
                      <Card key={r.id} style={{ gap: 10 }}>
                        <Pressable accessibilityRole="button" onPress={() => router.push(`/recipe/${r.id}`)} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                          <Photo uri={r.image_path} size={64} radius={12} />
                          <View style={{ flex: 1, gap: 2 }}>
                            <T size={15} weight="bold" numberOfLines={2}>
                              {tr(r.name)}
                            </T>
                            <T size={12.5} color={colors.muted}>
                              {/^\d{1,2}:\d{2}$/.test(leave) ? tr('Start at {0}', [to12(bringStart(leave, r, people))]) + ' · ' : ''}
                              {tr('{0} min', [minutesOf(r)])}
                            </T>
                          </View>
                        </Pressable>
                        <Button label={tr('Add to Shopping')} variant="secondary" busy={busy === r.id} onPress={() => add(r)} style={{ height: 42 }} />
                      </Card>
                    ))}
                  </>
                )}
              </>
            )}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.linen },
  content: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 40, gap: 14 },
  back: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  big: { width: '48%', flexGrow: 1, alignItems: 'center', gap: 6, backgroundColor: colors.card, borderWidth: 2, borderColor: colors.line, borderRadius: 18, padding: 14 },
  bigIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' },
  on: { borderColor: colors.espresso, backgroundColor: colors.tint },
  tile: { width: '31%', flexGrow: 1, alignItems: 'center', gap: 6, backgroundColor: colors.card, borderWidth: 2, borderColor: colors.line, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 4 },
  circle: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderWidth: 2, borderColor: colors.line, borderRadius: 16, padding: 10 },
  step: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  time: { width: 80, height: 42, borderWidth: 1, borderColor: colors.line, borderRadius: 12, textAlign: 'center', fontSize: 17, color: colors.espresso, backgroundColor: colors.white },
  buy: { width: '48%', flexGrow: 1, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 16, overflow: 'hidden' },
});
