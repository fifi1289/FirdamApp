import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Photo } from '@/components/kitchen-ui';
import { Button, T } from '@/components/ui';
import { isRTL, tr } from '@/lib/i18n';
import { checkRecipe, fitsDiets, ingredientNames, isSafeFor, loadRecipes, recipeImage, totalMinutes, type RecipeRow } from '@/lib/kitchen';
import { useKitchen } from '@/lib/kitchen-store';
import { sameFood } from '@/shared/kitchen-items';
import { SOFT_DIETS } from '@/shared/plan-core';
import { CUISINE_CHOICES, dislikedIngredient, type Choice } from '@/shared/setup-core';
import { GUIDE_MEALS, GUIDE_MEAL_LABEL, HAVE_CHOICES, assumedStaple, countUses, guideMealOf, isBrunch, pickIdeas, type GuideCandidate, type GuideMeal } from '@/shared/cook-guide';
import { formatAmount, isBasic } from '@/shared/pantry-units';
import { colors, radius } from '@/theme';
import { CuisinePicker } from '@/components/cuisine-picker';

type Step = 'meals' | 'have' | 'cuisines' | 'ideas';
const STEPS: Step[] = ['meals', 'have', 'cuisines', 'ideas'];
type Check = ReturnType<typeof checkRecipe>;

/** "Cook with what I have", one question at a time, then 3 ideas per meal. Same as firdam.com (recipes → Cook with what I have). */
export default function CookGuideScreen() {
  const k = useKitchen();
  const [recipes, setRecipes] = useState<RecipeRow[] | null>(null);
  const [step, setStep] = useState<Step>('meals');
  // Matching every recipe against what you have is slow: only once you've finished choosing, not on each tap.
  const matching = step === 'cuisines' || step === 'ideas';
  const [meals, setMeals] = useState<GuideMeal[]>([]);
  const [have, setHave] = useState<string[]>([]);
  const [typed, setTyped] = useState('');
  const [usePantry, setUsePantry] = useState(true);
  const [cuisines, setCuisines] = useState<string[]>([]);
  const [round, setRound] = useState<Record<string, number>>({});

  useEffect(() => {
    loadRecipes().then(setRecipes).catch(() => setRecipes([]));
  }, []);

  const allergies = k.prefs?.allergies ?? [];
  // Soft wishes (high-protein, low-sugar…) only sort the ideas; firm diets (vegetarian…) filter them.
  const diets = (k.prefs?.dietaryPreferences ?? []).filter((d) => !SOFT_DIETS.includes(d.toLowerCase()));
  const dislikes = (k.prefs as { dislikes?: string[] } | null)?.dislikes ?? [];
  const usual = useMemo(() => Array.from(new Set(Object.values(k.prefs?.cuisinePreferences ?? {}).flat())), [k.prefs]);
  const portions = k.household?.portions ?? 2;
  const pantryOn = usePantry && k.pantry.length > 0;
  const answeredHave = have.length > 0 || pantryOn;

  const stock = useMemo(
    () => [...(pantryOn ? k.pantry : []), ...have.map((name, i) => ({ id: `have-${i}`, name, quantity: 1, unit: 'Pack' }))] as typeof k.pantry,
    [pantryOn, k.pantry, have],
  );

  const { candidates, checks, byId } = useMemo(() => {
    const checks = new Map<string, Check>();
    const byId = new Map<string, RecipeRow>();
    const candidates: GuideCandidate[] = [];
    const named = [...have, ...(pantryOn ? k.pantry.map((p) => p.name) : [])];
    const soon = Date.now() + 4 * 24 * 3600 * 1000;
    const expiring = k.pantry.filter((p) => p.expiration_date && new Date(p.expiration_date).getTime() <= soon);
    for (const r of recipes ?? []) {
      if (!isSafeFor(r, allergies) || !fitsDiets(r, diets)) continue;
      const names = ingredientNames(r);
      if (dislikes.length && dislikedIngredient(names, dislikes)) continue;
      byId.set(r.id, r);
      const c: GuideCandidate = {
        key: r.id,
        name: r.name,
        meal: guideMealOf(r.meal_type?.name),
        brunch: isBrunch(r.meal_type?.name, (r.recipe_tags ?? []).map((t) => t.tag?.name ?? ''), totalMinutes(r)),
        cuisine: r.cuisine?.name ?? null,
        minutes: totalMinutes(r),
      };
      if (answeredHave && matching && names.length) {
        const check = checkRecipe(r, stock, portions);
        checks.set(r.id, check);
        c.toBuy = check.lines.filter((l) => (l.status === 'missing' || l.status === 'short') && !isBasic(l.need.name) && !assumedStaple(l.need.name)).length;
        c.uses = countUses(names, named, sameFood);
        c.usesExpiring = expiring.some((e) => names.some((n) => sameFood(e.name, n)));
      }
      candidates.push(c);
    }
    return { candidates, checks, byId };
  }, [recipes, allergies, diets, dislikes, answeredHave, matching, stock, have, pantryOn, k.pantry, portions]);

  const cuisineChoices: Choice[] = useMemo(() => {
    const count = new Map<string, number>();
    for (const c of candidates) if (c.cuisine && c.meal && meals.includes(c.meal)) count.set(c.cuisine, (count.get(c.cuisine) ?? 0) + 1);
    const order = CUISINE_CHOICES.map((c) => c.key);
    return [...count.keys()]
      .sort((a, b) => Number(usual.includes(b)) - Number(usual.includes(a)) || (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99))
      .map((c) => ({ key: c, label: c }));
  }, [candidates, meals, usual]);

  const i = STEPS.indexOf(step);
  const toggle = (list: string[], key: string) => (list.includes(key) ? list.filter((x) => x !== key) : [...list, key]);
  const back = () => (i === 0 ? (router.canGoBack() ? router.back() : router.replace('/')) : setStep(STEPS[i - 1]));
  const skip =
    step === 'have'
      ? () => (setHave([]), setUsePantry(false), setStep('cuisines'))
      : step === 'cuisines'
        ? () => (setCuisines([]), setStep('ideas'))
        : null;
  const addTyped = () => {
    const items = typed.split(/,|\band\b|\bet\b|،|\n/i).map((s) => s.trim()).filter((s) => s.length > 1);
    if (items.length) setHave((cur) => [...new Set([...cur, ...items])]);
    setTyped('');
  };

  const [title, sub] =
    step === 'meals'
      ? ['What are you cooking for?', 'Pick as many as you like.']
      : step === 'have'
        ? ['What do you have?', 'Tap what’s in your kitchen, or skip to see ideas anyway.']
        : step === 'cuisines'
          ? ['Any cuisine in mind?', 'Pick as many as you like, or skip for your usual ones.']
          : ['Your ideas', answeredHave ? 'Using what you have, safe for your family.' : 'Safe for your family.'];

  const answers = { meals, have: answeredHave ? [...have, ...(pantryOn ? ['pantry'] : [])] : [], cuisines, usualCuisines: usual };
  const extraHave = have.filter((h) => !(HAVE_CHOICES as readonly string[]).includes(h));

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.top}>
        <Pressable accessibilityRole="button" accessibilityLabel={tr('Back')} onPress={back} style={styles.round}>
          <T size={20} weight="bold">{isRTL() ? '›' : '‹'}</T>
        </Pressable>
        <View style={styles.bars} accessibilityLabel={tr('Step {0} of {1}', [i + 1, STEPS.length])}>
          {STEPS.map((s, n) => (
            <View key={s} style={[styles.bar, { backgroundColor: n <= i ? colors.espresso : colors.line }]} />
          ))}
        </View>
        {skip ? (
          <Pressable accessibilityRole="button" onPress={skip} hitSlop={10}>
            <T weight="bold" size={14} color={colors.muted}>{tr('Skip')}</T>
          </Pressable>
        ) : (
          <View style={{ width: 30 }} />
        )}
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <T weight="extrabold" size={32} style={{ lineHeight: 38 }} accessibilityRole="header">{tr(title)}</T>
        <T color={colors.muted}>{tr(sub)}</T>

        {step === 'meals' && <Chips choices={GUIDE_MEALS.map((m) => ({ key: m, label: GUIDE_MEAL_LABEL[m] }))} picked={meals} onToggle={(key) => setMeals(toggle(meals, key) as GuideMeal[])} />}

        {step === 'have' && (
          <>
            {k.pantry.length > 0 && (
              <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: usePantry }} onPress={() => setUsePantry((v) => !v)} style={[styles.row, usePantry && { borderColor: colors.espresso }]}>
                <View style={[styles.check, usePantry && { backgroundColor: colors.espresso, borderColor: colors.espresso }]}>
                  {usePantry ? <T size={14} weight="bold" color={colors.white}>✓</T> : null}
                </View>
                <T weight="bold" style={{ flex: 1 }}>{tr('Use the {0} items in my pantry', [k.pantry.length])}</T>
              </Pressable>
            )}
            <Chips choices={HAVE_CHOICES.map((h) => ({ key: h, label: h }))} picked={have} onToggle={(key) => setHave(toggle(have, key))} />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput
                value={typed}
                onChangeText={setTyped}
                onSubmitEditing={addTyped}
                returnKeyType="done"
                placeholder={tr('Something else? e.g. okra, halloumi')}
                accessibilityLabel={tr('Ingredients you have')}
                placeholderTextColor={colors.muted}
                style={[styles.input, { flex: 1, textAlign: isRTL() ? 'right' : 'left' }]}
              />
              <Button label={tr('Add')} variant="secondary" onPress={addTyped} disabled={!typed.trim()} />
            </View>
            {extraHave.length > 0 && (
              <View style={styles.wrap}>
                {extraHave.map((x) => (
                  <Pressable key={x} accessibilityRole="button" accessibilityLabel={tr('Remove {0}', [x])} onPress={() => setHave(have.filter((h) => h !== x))} style={[styles.chip, styles.on]}>
                    <T weight="bold" size={14} color={colors.white}>{tr(x)} ✕</T>
                  </Pressable>
                ))}
              </View>
            )}
          </>
        )}

        {step === 'cuisines' &&
          (!recipes ? <ActivityIndicator color={colors.walnut} /> : <CuisinePicker options={cuisineChoices} picked={cuisines} onToggle={(key) => setCuisines(toggle(cuisines, key))} />)}

        {step === 'ideas' &&
          (!recipes ? (
            <ActivityIndicator color={colors.walnut} />
          ) : (
            meals.map((meal) => {
              const list = pickIdeas(candidates, { ...answers, meals: [meal] }, round[meal] ?? 0)[meal] ?? [];
              return (
                <View key={meal} style={{ gap: 10 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <T weight="extrabold" size={20} accessibilityRole="header">{tr(GUIDE_MEAL_LABEL[meal])}</T>
                    {list.length > 0 && (
                      <Pressable accessibilityRole="button" onPress={() => setRound({ ...round, [meal]: (round[meal] ?? 0) + 1 })} hitSlop={8}>
                        <T weight="bold" size={14} color={colors.walnut}>{tr('Show 3 others')}</T>
                      </Pressable>
                    )}
                  </View>
                  {list.length === 0 ? (
                    <View style={styles.note}>
                      <T size={14} color={colors.muted}>
                        {answeredHave
                          ? tr('Nothing fits what you have for this meal yet. Add a main food like chicken, eggs or lentils, or pick fewer cuisines.')
                          : tr('No recipes for this meal in the cuisines you picked. Try other cuisines.')}
                      </T>
                    </View>
                  ) : (
                    list.map((c) => {
                      const r = byId.get(c.key)!;
                      const check = checks.get(c.key);
                      const gaps = check?.lines.filter((l) => (l.status === 'missing' || l.status === 'short') && !isBasic(l.need.name) && !assumedStaple(l.need.name)) ?? [];
                      return (
                        <Pressable key={c.key} accessibilityRole="button" onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: r.id } })} style={styles.card}>
                          <Photo uri={recipeImage(r, meal === 'dessert' || meal === 'drink' ? 'snack' : meal)} size={84} radius={14} />
                          <View style={{ flex: 1, gap: 4 }}>
                            <T weight="bold" numberOfLines={2}>{tr(r.name)}</T>
                            <T size={13} color={colors.muted}>{[r.cuisine?.name ? tr(r.cuisine.name) : null, tr('{0} min', [totalMinutes(r)])].filter(Boolean).join(' · ')}</T>
                            {check ? (
                              gaps.length === 0 ? (
                                <T size={13} weight="bold" color={colors.sage}>✓ {tr('You have everything')}</T>
                              ) : (
                                <T size={13} color={colors.muted} numberOfLines={2}>
                                  {tr('To buy:')}{' '}
                                  {gaps.map((g) => `${g.shortfall?.quantity != null ? formatAmount(g.shortfall.quantity, g.shortfall.unit) + ' ' : ''}${tr(g.need.name)}`).join(', ')}
                                </T>
                              )
                            ) : null}
                            {c.usesExpiring ? <T size={13} weight="bold" color={colors.brickText}>{tr('Uses food expiring soon')}</T> : null}
                          </View>
                        </Pressable>
                      );
                    })
                  )}
                </View>
              );
            })
          ))}
      </ScrollView>

      <View style={styles.footer}>
        {step === 'meals' && <Button label={tr('Next')} onPress={() => setStep('have')} disabled={!meals.length} />}
        {step === 'have' && <Button label={tr('Next')} onPress={() => setStep('cuisines')} disabled={!answeredHave} />}
        {step === 'cuisines' && <Button label={tr('Show my ideas')} onPress={() => setStep('ideas')} disabled={!cuisines.length} />}
        {step === 'ideas' && <Button label={tr('Change my answers')} variant="secondary" onPress={() => (setRound({}), setStep('meals'))} />}
      </View>
    </SafeAreaView>
  );
}

function Chips({ choices, picked, onToggle }: { choices: Choice[]; picked: string[]; onToggle: (k: string) => void }) {
  return (
    <View style={styles.wrap}>
      {choices.map((c) => {
        const on = picked.includes(c.key);
        return (
          <Pressable key={c.key} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => onToggle(c.key)} style={[styles.chip, on && styles.on]}>
            <T weight="bold" size={14} color={on ? colors.white : colors.espresso}>{tr(c.label)}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.linen },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 8 },
  bars: { flex: 1, flexDirection: 'row', gap: 4 },
  bar: { flex: 1, height: 4, borderRadius: 2 },
  content: { padding: 20, gap: 16, paddingBottom: 40 },
  footer: { paddingHorizontal: 20, paddingBottom: 12, paddingTop: 6 },
  round: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { height: 42, paddingHorizontal: 15, borderRadius: 21, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card, justifyContent: 'center' },
  on: { backgroundColor: colors.espresso, borderColor: colors.espresso },
  input: { height: 48, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card, paddingHorizontal: 12, fontSize: 16, color: colors.espresso },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: radius.lg, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card, padding: 14 },
  check: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  note: { backgroundColor: colors.tint, borderRadius: radius.md, padding: 12 },
  card: { flexDirection: 'row', gap: 12, alignItems: 'center', borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, padding: 10 },
});
