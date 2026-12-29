import { sameFood } from '@/shared/kitchen-items';
import { router, useLocalSearchParams } from 'expo-router';
import { sameAllergy } from '@/shared/allergens';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/art';
import { Badge, Photo } from '@/components/kitchen-ui';
import { Button, Card, T } from '@/components/ui';
import { LittlePlateView, PlateSwitch, useLittlePlate } from '@/components/little-plates-section';
import { addShoppingItems, markHave, checkRecipe, fitsDiets, isSafeFor, loadRecipes, recipeAllergens, recipeImage, totalMinutes, type RecipeRow } from '@/lib/kitchen';
import { refreshKitchen, refreshShopping, useKitchen } from '@/lib/kitchen-store';
import { addRecipeSteps, loadRecipeTools } from '@/lib/recipe-i18n';
import { getCurrency } from '@/lib/finance';
import { AFFILIATE_NOTE, amazonStoreName } from '@/shared/shop-links';
import { recipeTools } from '@/shared/kitchen-tools';
import type { Line } from '@/shared/pantry-engine';
import { formatPortions } from '@/shared/pantry-portions';
import { colors } from '@/theme';
import { showAlert } from '@/components/firdam-alert';
import { ToBuyButton } from '@/components/to-buy-button';
import { STEP_HEAT_LABEL, stepHeat } from '@/shared/step-heat';
import { tr } from '@/lib/i18n';

const DIETS = ['Vegetarian', 'Vegan', 'Pescatarian', 'Gluten-free', 'Dairy-free', 'Low-carb', 'High-protein', 'Low-sugar', 'Low-sodium', 'Low-cholesterol', 'Kid-friendly'];

const STATUS: Record<string, { label: string; color: string }> = {
  enough: { label: 'have', color: colors.sage },
  'have-some': { label: 'have', color: colors.sage },
  staple: { label: 'have', color: colors.sage },
  basic: { label: 'cupboard', color: colors.muted },
  optional: { label: 'optional', color: colors.muted },
  'staple-low': { label: 'running low', color: '#8A5A16' },
  short: { label: 'not enough', color: '#8A5A16' },
  missing: { label: 'to buy', color: colors.brickText },
};

export default function RecipeScreen() {
  const { id, plate: openPlate, portions: portionsParam } = useLocalSearchParams<{ id: string; plate?: string; portions?: string }>();
  // Opened from the Ramadan plan: sized for the people at iftar (or fasting, for suhoor).
  const ramadanPortions = Number(portionsParam) > 0 ? Number(portionsParam) : null;
  const little = useLittlePlate(openPlate === '1');
  const insets = useSafeAreaInsets();
  const k = useKitchen();
  const [recipe, setRecipe] = useState<RecipeRow | null | undefined>(undefined);
  const [adding, setAdding] = useState(false);
  // Once added, the button rests so a second tap doesn't add the amounts again.
  const [added, setAdded] = useState(false);
  // Kitchen tools the recipe calls for, each with an Amazon search in the family's store.
  const [equipment, setEquipment] = useState<string[]>([]);
  const [currency, setCurrency] = useState<string | null>(null);
  useEffect(() => {
    loadRecipeTools(id).then(setEquipment).catch(() => {});
    getCurrency().then(setCurrency).catch(() => {});
  }, [id]);
  const tools = useMemo(() => recipeTools(equipment, currency), [equipment, currency]);
  // "I have it": the family already has this ingredient; add it to the pantry.
  const [having, setHaving] = useState<string | null>(null);
  const haveIt = async (l: Line) => {
    if (having) return;
    setHaving(l.need.name);
    try {
      await markHave(l);
      await refreshKitchen();
    } catch (e) {
      showAlert(tr('Could not add it to the pantry'), e instanceof Error ? e.message : tr('Please try again.'));
    } finally {
      setHaving(null);
    }
  };

  useEffect(() => {
    loadRecipes()
      // A recipe the AI chef just added may not be in the saved list yet: reload once.
      .then(async (all) => all.find((r) => r.id === id) ?? (await loadRecipes(true)).find((r) => r.id === id) ?? null)
      .then(async (r) => {
        // French / Arabic steps for this recipe, when they exist.
        if (r) {
          const english = r.recipe_steps.slice().sort((a, b) => a.step_number - b.step_number).map((s) => s.instruction);
          await addRecipeSteps(r.id, english).catch(() => {});
        }
        return r;
      })
      .then(setRecipe)
      .catch(() => setRecipe(null));
  }, [id]);

  const portions = ramadanPortions ?? k.household?.portions ?? 2;
  const check = useMemo(() => (recipe ? checkRecipe(recipe, k.pantry, portions) : null), [recipe, k.pantry, portions]);
  const toBuy = check?.lines.filter((l) => l.status === 'missing' || l.status === 'short') ?? [];
  // What isn't on the shopping list yet: the button never adds a food twice.
  const toAdd = toBuy.filter((l) => !k.items.some((i) => !i.checked && sameFood(i.name, l.need.name)));
  const allergies = k.prefs?.allergies ?? [];

  if (recipe === undefined) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator color={colors.walnut} />
      </SafeAreaView>
    );
  }
  if (!recipe || !check) {
    return (
      <SafeAreaView style={[styles.center, { padding: 24, gap: 12 }]}>
        <T>{tr('This recipe could not be found.')}</T>
        <Button label={tr('Back')} variant="secondary" onPress={() => router.back()} />
      </SafeAreaView>
    );
  }

  const safe = isSafeFor(recipe, allergies);
  // When only some of the family has the allergy, say who the recipe isn't for.
  const members = k.household?.members ?? [];
  const clashes = safe ? [] : allergies.filter((a) => !isSafeFor(recipe, [a]));
  const notFor = members.filter((m) => m.allergies.some((x) => clashes.some((a) => sameAllergy(a, x))));
  const everyoneAvoids =
    !clashes.length || clashes.some((a) => !members.some((m) => m.allergies.some((x) => sameAllergy(a, x)))) || notFor.length >= Math.max(k.household?.people ?? 1, members.length);
  const found = recipeAllergens(recipe);
  const familyDiets = k.prefs?.dietaryPreferences ?? [];
  const missedDiets = familyDiets.filter((d) => !fitsDiets(recipe, [d]));
  const suits = DIETS.filter((d) => fitsDiets(recipe, [d]));
  const steps = recipe.recipe_steps.slice().sort((a, b) => a.step_number - b.step_number);
  const h = k.household;

  const addMissing = async () => {
    if (!k.listId) return;
    setAdding(true);
    try {
      const added = await addShoppingItems(
        k.listId,
        toAdd.map((l) => l.shortfall ?? { name: l.need.name, quantity: l.scaled, unit: l.need.unit }),
        k.items
      );
      await refreshShopping();
      setAdded(true);
      showAlert(added ? tr('Added to Shopping ({0})', [added]) : tr('Already on your list'), added ? tr('If the food was already on the list, the amounts were added together.') : undefined);
    } catch (e) {
      showAlert(tr('Could not add'), e instanceof Error ? e.message : tr('Please try again.'));
    } finally {
      setAdding(false);
    }
  };

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={{ paddingBottom: 120 }}>
        <Photo uri={recipeImage(recipe)} height={280} radius={0} />
        <Pressable accessibilityRole="button" accessibilityLabel={tr('Back')} onPress={() => router.back()} style={[styles.back, { top: insets.top + 8 }]}>
          <Icon name="back" size={20} color={colors.espresso} />
        </Pressable>

        <View style={styles.sheet}>
          <T size={12.5} weight="bold" color={colors.walnut} style={{ letterSpacing: 0.4 }}>
            {tr('{0} · {1} MIN', [tr(recipe.cuisine?.name ?? 'Halal').toUpperCase(), totalMinutes(recipe) || '–'])}
          </T>
          <T weight="extrabold" size={28} style={{ letterSpacing: -0.5, marginTop: 4 }} accessibilityRole="header">
            {tr(recipe.name)}
          </T>
          {recipe.short_description ? (
            <T size={14.5} color="#5F5048" style={{ marginTop: 6, lineHeight: 21 }}>
              {tr(recipe.short_description)}
            </T>
          ) : null}

          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
            {allergies.length ? (
              <Badge label={safe ? tr('Safe: no {0}', [allergies.join(', ').toLowerCase()]) : everyoneAvoids ? tr('Contains a family allergy') : tr('Not for {0}', [notFor.map((m) => m.first_name).join(tr(' and '))])} tone={safe ? 'sage' : 'brick'} />
            ) : null}
            <Badge label={tr('Halal ingredients')} tone="walnut" />
            {found.length && !allergies.length ? <Badge label={tr('Contains {0}', [found.map((a) => tr(a)).join(tr(', ')).toLowerCase()])} tone="amber" /> : null}
            {familyDiets.length ? (
              <Badge
                label={missedDiets.length ? tr('Not {0}', [missedDiets.join(', ').toLowerCase()]) : tr('Fits your diet: {0}', [familyDiets.join(', ').toLowerCase()])}
                tone={missedDiets.length ? 'brick' : 'sage'}
              />
            ) : null}
          </View>
          {suits.length ? (
            <T size={13} color={colors.muted} style={{ marginTop: 8 }}>
              {tr('Suits: {0}', [suits.join(' · ')])}
            </T>
          ) : null}

          <PlateSwitch ones={little.ones} stages={little.stages} plate={little.plate} onChange={little.setPlate} ingredients={check.lines.map((l) => l.need.name)} />

          {little.plate ? (
            <LittlePlateView
              stage={little.plate}
              ones={little.ones}
              id={recipe.id}
              name={recipe.name}
              ingredients={check.lines.map((l) => l.need.name)}
              steps={steps.map((st) => st.instruction)}
              allergies={allergies}
            />
          ) : (
          <>
          <Card style={styles.portions}>
            <View style={{ flex: 1 }}>
              <T weight="bold">{ramadanPortions ? tr('Sized for your Ramadan') : tr('Sized for your family')}</T>
              <T size={12.5} color={colors.muted}>
                {ramadanPortions
                  ? tr('{0} portions · recipe serves {1}', [formatPortions(ramadanPortions), recipe.servings ?? '–'])
                  : h
                    ? tr('{0} people{1} · recipe serves {2}', [h.people, h.children ? `, ${h.children === 1 ? tr('1 child') : tr('{0} children', [h.children])}` : '', recipe.servings ?? '–'])
                    : tr('Add your family in Family to size portions')}
              </T>
            </View>
            <T weight="extrabold" size={22} color={colors.walnut}>
              {formatPortions(portions)}
            </T>
          </Card>

          <View style={styles.sectionHead}>
            <T weight="bold" size={17}>
              {tr('Ingredients')}
            </T>
            {k.pantry.length ? (
              <T size={13} weight="bold" color={toBuy.length ? '#8A5A16' : colors.sage}>
                {toBuy.length ? tr('{0} to buy', [toBuy.length]) : tr('All at home')}
              </T>
            ) : null}
          </View>
          <Card style={{ paddingVertical: 2 }}>
            {check.lines.map((l, i) => {
              const s = STATUS[l.status] ?? STATUS.missing!;
              return (
                <View key={`${l.need.name}-${i}`} style={[styles.ing, i < check.lines.length - 1 && styles.line]}>
                  <T size={14.5} style={{ flex: 1 }}>
                    {tr(l.need.name)}
                  </T>
                  <T size={13} color={colors.muted}>
                    {l.neededText}
                  </T>
                  {l.status === 'missing' || l.status === 'short' ? (
                    <View style={{ alignItems: 'flex-end', gap: 4, minWidth: 84 }}>
                      <ToBuyButton line={l} label={tr(s.label)} color={s.color} />
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={tr('I have {0}', [l.need.name])}
                        onPress={() => haveIt(l)}
                        style={styles.have}
                        hitSlop={6}
                      >
                        <T size={11.5} weight="bold" color={colors.sageDark}>
                          {having === l.need.name ? '…' : tr('I have it')}
                        </T>
                      </Pressable>
                    </View>
                  ) : k.pantry.length ? (
                    <T size={12.5} weight="bold" color={s.color} style={{ width: 76, textAlign: 'right' }}>
                      {tr(s.label)}
                    </T>
                  ) : null}
                </View>
              );
            })}
          </Card>

          {tools.length ? (
            <>
              <T weight="bold" size={17} style={{ marginTop: 22, marginBottom: 8 }}>
                {tr('Helps to have')}
              </T>
              <Card style={{ paddingVertical: 2 }}>
                {tools.map((t, i) => (
                  <Pressable
                    key={t.name}
                    accessibilityRole="link"
                    accessibilityLabel={tr('See {0} on {1}', [tr(t.name), amazonStoreName(currency)])}
                    onPress={() => Linking.openURL(t.url)}
                    style={[styles.tool, i < tools.length - 1 && styles.line]}
                  >
                    <View style={{ flex: 1 }}>
                      <T size={15} weight="semibold">
                        {tr(t.name)}
                      </T>
                      <T size={12.5} color={colors.muted}>
                        {tr(t.alt)}
                      </T>
                    </View>
                    <T size={12.5} weight="bold" color={colors.walnut}>
                      {tr('Buy online ↗')}
                    </T>
                  </Pressable>
                ))}
              </Card>
              {tools.some((t) => t.affiliate) ? (
                <T size={12} color={colors.muted} style={{ marginTop: 6, lineHeight: 17 }}>
                  {tr(AFFILIATE_NOTE)}
                </T>
              ) : null}
            </>
          ) : null}

          <T weight="bold" size={17} style={{ marginTop: 22, marginBottom: 8 }}>
            {tr('Method')}
          </T>
          {recipe.needs_ahead ? (
            <T size={13.5} weight="bold" color={colors.walnut} style={{ marginBottom: 10 }}>
              {tr('Start ahead: this recipe needs an overnight soak, or several hours of marinating or chilling.')}
            </T>
          ) : null}
          <View style={{ gap: 12 }}>
            {steps.map((s, i) => (
              <View key={s.step_number} style={{ flexDirection: 'row', gap: 12 }}>
                <View style={styles.stepNo}>
                  <T size={13} weight="bold" color={colors.walnut}>
                    {i + 1}
                  </T>
                </View>
                <View style={{ flex: 1, gap: 6 }}>
                  <T size={15} style={{ lineHeight: 22 }}>
                    {tr(s.instruction)}
                  </T>
                  {(() => {
                    const heat = stepHeat(s.instruction);
                    return heat ? (
                      <View style={styles.heat}>
                        <T size={12} weight="semibold" color="#9A3412">
                          {'🔥 '}
                          {tr(STEP_HEAT_LABEL[heat])}
                        </T>
                      </View>
                    ) : null;
                  })()}
                </View>
              </View>
            ))}
          </View>
          </>
          )}
          <T size={12} color={colors.muted} style={{ marginTop: 18, lineHeight: 18 }}>
            {tr('Allergy labels are worked out from the ingredient names. Always check the labels on the products you buy, and choose halal-certified meat, stock and gelatin.')}
          </T>
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        {toBuy.length ? (
          <Button
            label={added ? tr('Added to Shopping') : !toAdd.length ? tr('All on your shopping list ✓') : k.pantry.length ? tr('Add {0} missing to Shopping', [toAdd.length]) : tr('Add {0} ingredients to Shopping', [toAdd.length])}
            onPress={addMissing}
            busy={adding}
            disabled={added || !toAdd.length}
          />
        ) : (
          <Button label={tr('All set — enjoy cooking')} variant="secondary" onPress={() => router.back()} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  heat: { alignSelf: 'flex-start', backgroundColor: '#FFEDD5', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
  have: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10, borderWidth: 1, borderColor: '#CFE0C6', backgroundColor: '#EEF4EA' },
  screen: { flex: 1, backgroundColor: colors.linen },
  center: { flex: 1, backgroundColor: colors.linen, alignItems: 'center', justifyContent: 'center' },
  back: { position: 'absolute', left: 16, width: 44, height: 44, borderRadius: 22, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  sheet: { marginTop: -24, backgroundColor: colors.linen, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20 },
  portions: { flexDirection: 'row', alignItems: 'center', marginTop: 16 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 22, marginBottom: 8 },
  ing: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46 },
  tool: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, paddingVertical: 8 },
  line: { borderBottomWidth: 1, borderBottomColor: colors.line },
  stepNo: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 12, backgroundColor: colors.linen, borderTopWidth: 1, borderTopColor: colors.line },
});
