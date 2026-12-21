import { isBrunch } from '@/shared/cook-guide';
import { router } from 'expo-router';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Badge, Chip, Photo } from '@/components/kitchen-ui';
import { Button, T } from '@/components/ui';
import { checkRecipe, fitsDiets, isSafeFor, loadRecipes, recipeImage, totalMinutes, type RecipeRow } from '@/lib/kitchen';
import { useKitchen } from '@/lib/kitchen-store';
import { colors, fonts } from '@/theme';
import { tr } from '@/lib/i18n';
import { sameFood } from '@/shared/kitchen-items';
import { sameAllergy } from '@/shared/allergens';

type Filter = 'safe' | 'quick' | 'cook';

/** "lentils" → "lentil", "berries" → "berry": so the plural finds the dish too. */
const stem = (w: string) => (w.length > 3 ? w.replace(/ies$/, 'y').replace(/(es|s)$/, '') : w);

/** Whether a recipe matches every word typed, in its name, cuisine or ingredients. */
function matchesQuery(r: RecipeRow, q: string): boolean {
  const words = q.split(/\s+/).filter(Boolean).map(stem);
  if (!words.length) return true;
  const hay = [r.name, tr(r.name), r.cuisine?.name ?? '', ...r.recipe_ingredients.map((x) => x.ingredient?.name ?? '')].join(' ').toLowerCase();
  return words.every((w) => hay.includes(w));
}

const MEALS = ['breakfast', 'brunch', 'lunch', 'dinner', 'snack', 'dessert'] as const;
const MEAL_LABEL: Record<(typeof MEALS)[number], string> = { breakfast: 'Breakfast', brunch: 'Brunch', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snack', dessert: 'Dessert' };
const DIETS = ['Vegetarian', 'Vegan', 'Pescatarian', 'Gluten-free', 'Dairy-free', 'Low-carb', 'High-protein', 'Low-sugar', 'Low-sodium', 'Low-cholesterol', 'Kid-friendly'];

/** Recipes shown per page; "Show more" adds the next page. */
const PAGE_SIZE = 40;

/** With `use` (a pantry food, e.g. "Tomatoes") only recipes that use it are shown. */
/**
 * `allow` and `except` come from a pantry food only some of the family avoids: the list is
 * safe for everyone else (those allergies are set aside) and says who it isn't for.
 */
export function RecipesView({ use, allow, except }: { use?: string; allow?: string; except?: string } = {}) {
  const k = useKitchen();
  const [food, setFood] = useState<string | null>(use || null);
  useEffect(() => setFood(use || null), [use]);
  const [setAside, setSetAside] = useState<string[]>(allow ? allow.split(',').filter(Boolean) : []);
  useEffect(() => setSetAside(allow ? allow.split(',').filter(Boolean) : []), [allow]);
  const [recipes, setRecipes] = useState<RecipeRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<Set<Filter>>(new Set(['safe']));
  const [limit, setLimit] = useState(PAGE_SIZE);
  // "Show the closest": still safe for allergies, but not every diet wish has to match.
  const [relaxed, setRelaxed] = useState(false);
  const [meal, setMeal] = useState<string | null>(null);
  const [cuisine, setCuisine] = useState<string | null>(null);
  const [diet, setDiet] = useState<string | null>(null);
  const [sheet, setSheet] = useState(false);
  // A new search or filter starts again from the top.
  useEffect(() => setLimit(PAGE_SIZE), [query, filters, meal, cuisine, diet, food]);

  useEffect(() => {
    loadRecipes()
      .then(setRecipes)
      .catch((e) => setError(e instanceof Error ? e.message : tr('Could not load recipes.')));
  }, []);

  const familyAllergies = k.prefs?.allergies ?? [];
  // Set aside only while showing that food for everyone except the person who avoids it.
  const allergies = useMemo(
    () => (food && setAside.length ? familyAllergies.filter((a) => !setAside.some((b) => sameAllergy(a, b))) : familyAllergies),
    [familyAllergies, setAside, food],
  );
  const diets = k.prefs?.dietaryPreferences ?? [];
  const portions = k.household?.portions ?? 2;

  // Cuisines in the library, most recipes first.
  const cuisines = useMemo(() => {
    const count = new Map<string, number>();
    for (const r of recipes ?? []) if (r.cuisine?.name) count.set(r.cuisine.name, (count.get(r.cuisine.name) ?? 0) + 1);
    return [...count.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c);
  }, [recipes]);

  const shown = useMemo(() => {
    if (!recipes) return [];
    const q = query.trim().toLowerCase();
    return recipes
      .filter((r) => matchesQuery(r, q))
      .filter((r) => !filters.has('safe') || (isSafeFor(r, allergies) && (relaxed || fitsDiets(r, diets))))
      .filter((r) => !filters.has('quick') || totalMinutes(r) <= 30)
      .filter((r) =>
        !meal
          ? true
          : meal === 'brunch'
            ? isBrunch(r.meal_type?.name, (r.recipe_tags ?? []).map((t) => t.tag?.name ?? ''), totalMinutes(r))
            : (r.meal_type?.name ?? '').toLowerCase().includes(meal),
      )
      .filter((r) => !cuisine || r.cuisine?.name === cuisine)
      .filter((r) => !diet || fitsDiets(r, [diet]))
      .filter((r) => !food || r.recipe_ingredients.some((x) => !!x.ingredient?.name && sameFood(food, x.ingredient.name)))
      .map((r) => ({ r, check: k.pantry.length ? checkRecipe(r, k.pantry, portions) : null }))
      .filter(({ check }) => !filters.has('cook') || (check && check.verdict !== 'far'))
      .sort((a, b) => (filters.has('cook') && a.check && b.check ? a.check.missingCount - b.check.missingCount : 0));
  }, [recipes, query, filters, meal, cuisine, diet, food, allergies, diets, k.pantry, portions, relaxed]);

  // How many recipes match the search alone, to explain an empty list.
  const matchingSearch = useMemo(() => (recipes && query.trim() ? recipes.filter((r) => matchesQuery(r, query.trim().toLowerCase())).length : 0), [recipes, query]);

  const toggle = (f: Filter) =>
    setFilters((cur) => {
      const next = new Set(cur);
      if (next.has(f)) next.delete(f);
      else next.add(f);
      return next;
    });

  // Allergies and diets are saved in English ("Eggs", "gluten-free"): show them in the app's language.
  const word = (w: string) => {
    const cap = w ? w[0].toUpperCase() + w.slice(1) : w;
    const t = tr(cap);
    return t !== cap ? t : tr(w);
  };
  const active = [
    ...(food ? [{ label: tr('Recipes with {0}', [tr(food).toLowerCase()]), clear: () => (setFood(null), setSetAside([])) }] : []),
    ...(filters.has('safe') ? [{ label: allergies.length ? tr('Safe for my family') : tr('Fits my diet'), clear: () => toggle('safe') }] : []),
    ...(filters.has('quick') ? [{ label: tr('30 min or less'), clear: () => toggle('quick') }] : []),
    ...(filters.has('cook') ? [{ label: tr('Cook with what I have'), clear: () => toggle('cook') }] : []),
    ...(meal ? [{ label: word(meal), clear: () => setMeal(null) }] : []),
    ...(diet ? [{ label: word(diet), clear: () => setDiet(null) }] : []),
    ...(cuisine ? [{ label: tr(cuisine), clear: () => setCuisine(null) }] : []),
  ];
  const activeCount = active.length;

  if (error) return <T color={colors.brickText}>{error}</T>;
  if (!recipes) return <ActivityIndicator color={colors.walnut} style={{ marginTop: 24 }} />;

  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={tr('Search {0} halal recipes', [recipes.length])}
          placeholderTextColor="#9C8D84"
          accessibilityLabel={tr('Search recipes')}
          style={[styles.search, { flex: 1 }]}
          returnKeyType="search"
          clearButtonMode="while-editing"
        />
        <Pressable accessibilityRole="button" accessibilityLabel={tr('Filters')} onPress={() => setSheet(true)} style={styles.filterBtn}>
          <T size={14} weight="bold" color={colors.linen}>
            {activeCount ? tr('Filters · {0}', [activeCount]) : tr('Filters')}
          </T>
        </Pressable>
      </View>
      {activeCount ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {active.map((f) => (
            <Chip key={f.label} label={`${f.label}  ✕`} selected onPress={f.clear} />
          ))}
        </ScrollView>
      ) : null}

      <Modal visible={sheet} transparent animationType="slide" onRequestClose={() => setSheet(false)}>
        <Pressable style={styles.backdrop} onPress={() => setSheet(false)} accessibilityLabel={tr('Close filters')}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <ScrollView contentContainerStyle={{ gap: 16 }}>
              <T weight="extrabold" size={20}>
                {tr('Filters')}
              </T>
              <Section title={tr('For')}>
                <Chip label={allergies.length ? tr('Safe for my family') : tr('Fits my diet')} selected={filters.has('safe')} onPress={() => toggle('safe')} tone="sage" />
                <Chip label={tr('30 min or less')} selected={filters.has('quick')} onPress={() => toggle('quick')} />
                <Chip label={tr('Cook with what I have')} selected={false} onPress={() => router.push('/cook-guide')} />
              </Section>
              <Section title={tr('Meal')}>
                {MEALS.map((m) => (
                  <Chip key={m} label={tr(MEAL_LABEL[m])} selected={meal === m} onPress={() => setMeal(meal === m ? null : m)} />
                ))}
              </Section>
              <Section title={tr('Diet')}>
                {DIETS.map((d) => (
                  <Chip key={d} label={tr(d)} selected={diet === d} onPress={() => setDiet(diet === d ? null : d)} tone="sage" />
                ))}
              </Section>
              <Section title={tr('Cuisine')}>
                {cuisines.map((c) => (
                  <Chip key={c} label={tr(c)} selected={cuisine === c} onPress={() => setCuisine(cuisine === c ? null : c)} />
                ))}
              </Section>
              <Button label={tr('Show {0} recipe{1}', [shown.length, shown.length === 1 ? '' : 's'])} onPress={() => setSheet(false)} />
              <Button
                label={tr('Clear all')}
                variant="text"
                onPress={() => {
                  setMeal(null);
                  setCuisine(null);
                  setDiet(null);
                  setFilters(new Set());
                }}
              />
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
      {food && setAside.length && except ? (
        <View style={styles.notFor}>
          <T size={13} color={colors.brickText} style={{ lineHeight: 18 }}>
            {tr('Not for {0}, who avoids {1}: keep their portion separate. These recipes are safe for everyone else.', [except.split(',').join(tr(' and ')), setAside.map((a) => tr(a).toLowerCase()).join(tr(', '))])}
          </T>
        </View>
      ) : null}
      <T size={12.5} color={colors.muted}>
        {shown.length > limit ? tr('Showing {0} of {1} recipes', [limit, shown.length]) : tr('{0} recipe{1}', [shown.length, shown.length === 1 ? '' : 's'])}
        {filters.has('safe') && allergies.length ? tr(' · without {0}', [allergies.map(word).join(', ').toLowerCase()]) : ''}
        {filters.has('safe') && diets.length ? ` · ${diets.map(word).join(', ').toLowerCase()}` : ''}
      </T>

      {shown.slice(0, limit).map(({ r, check }) => (
        <Pressable key={r.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: r.id } })} style={styles.card}>
          <Photo uri={recipeImage(r)} size={76} />
          <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
            <T size={11.5} weight="bold" color={colors.walnut} style={{ letterSpacing: 0.4 }} numberOfLines={1}>
              {tr('{0} · {1} MIN', [tr(r.cuisine?.name ?? 'Halal').toUpperCase(), totalMinutes(r) || '–'])}
            </T>
            <T size={15.5} weight="bold" numberOfLines={2}>
              {tr(r.name)}
            </T>
            {check ? (
              <Badge
                label={check.verdict === 'ready' ? tr('Cook now') : check.missingCount + check.shortCount === 1 ? tr('1 thing to buy') : tr('{0} things to buy', [check.missingCount + check.shortCount])}
                tone={check.verdict === 'ready' ? 'sage' : check.verdict === 'almost' ? 'amber' : 'walnut'}
              />
            ) : null}
          </View>
        </Pressable>
      ))}
      {shown.length > limit ? (
        <Button
          label={tr('Show {0} more', [Math.min(PAGE_SIZE, shown.length - limit)])}
          variant="secondary"
          onPress={() => setLimit((n) => n + PAGE_SIZE)}
        />
      ) : null}
      {relaxed && filters.has('safe') && diets.length ? (
        <Pressable accessibilityRole="button" onPress={() => setRelaxed(false)} hitSlop={6}>
          <T size={13} color={colors.muted}>
            {tr('Showing recipes safe for your allergies; not every diet wish matches.')} <T size={13} weight="bold" color={colors.walnut}>{tr('Match everything again')}</T>
          </T>
        </Pressable>
      ) : null}
      {shown.length === 0 ? (
        <View style={styles.empty}>
          {matchingSearch > 0 && filters.has('safe') && !relaxed && diets.length ? (
            <>
              <T size={15} weight="bold">
                {tr('{0} recipes with “{1}”, but none fit everything your family chose.', [matchingSearch, query.trim()])}
              </T>
              <T size={13.5} color={colors.muted} style={{ lineHeight: 19 }}>
                {tr('Your family’s choices: {0}. Few recipes meet all of them at once.', [[...diets.map(word), ...allergies.map((a) => tr('no {0}', [word(a).toLowerCase()]))].join(', ').toLowerCase()])}
              </T>
              <Button label={tr('Show the closest (still allergy-safe)')} onPress={() => setRelaxed(true)} />
            </>
          ) : query.trim() && matchingSearch === 0 ? (
            <T size={14} color={colors.muted} style={{ lineHeight: 20 }}>
              {tr('No recipe in the library has “{0}” yet. Try another word, like the main ingredient.', [query.trim()])}
            </T>
          ) : (
            <T size={14} color={colors.muted}>
              {tr('No recipes match. Try fewer filters.')}
            </T>
          )}
        </View>
      ) : null}
    </View>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <T size={12.5} weight="bold" color={colors.walnut} style={{ letterSpacing: 0.4 }}>
        {title.toUpperCase()}
      </T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  notFor: { backgroundColor: colors.brickTint, borderRadius: 12, padding: 10 },
  empty: { gap: 10, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 16, padding: 14 },
  filterBtn: { height: 48, paddingHorizontal: 16, borderRadius: 16, backgroundColor: colors.espresso, alignItems: 'center', justifyContent: 'center' },
  backdrop: { flex: 1, backgroundColor: 'rgba(40,28,20,0.35)', justifyContent: 'flex-end' },
  sheet: { maxHeight: '85%', backgroundColor: colors.linen, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 34 },
  search: { height: 48, borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, paddingHorizontal: 14, fontFamily: fonts.regular, fontSize: 15, color: colors.espresso },
  card: { flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 20, padding: 10 },
});
