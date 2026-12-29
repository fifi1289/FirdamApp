// GENERATED from features/meals/plan-core.ts by mobile/scripts/sync-shared.mjs — do not edit here.
/**
 * Meal plan building blocks shared by the website and the iPhone/Android app.
 * Keep this file free of React, Next.js and Supabase imports: the app copies it
 * (run `node mobile/scripts/sync-shared.mjs`).
 */
import { getMealImage } from './meal-images';
import type { MealPreferencesState } from './meals-config';
import { conflictsWithAllergies, fitsDiet } from './allergens';
import { dislikedIngredient } from './setup-core';
import { checkNeeds, Ledger, type PantryLike } from './pantry-engine';
import { tr } from '@/lib/i18n';

/** Prep plus cooking time, in minutes (0 when unknown). */
export function minutesOf(r: { prep_time_minutes?: number | null; cook_time_minutes?: number | null }) {
  return (r.prep_time_minutes ?? 0) + (r.cook_time_minutes ?? 0);
}
/** The longest a planned meal may take: 45 minutes Monday to Friday, an hour on Saturday and Sunday. */
export function maxMinutesOn(date: Date) {
  const d = date.getDay();
  return d === 0 || d === 6 ? 60 : 45;
}

export type MealDifficulty = 'Easy' | 'Medium' | 'Hard';

export interface MealIngredient {
  name: string;
  quantity: string;
  unit: string;
}

export interface MockMeal {
  id: string;
  name: string;
  type: string;
  description: string;
  image: string;
  ingredients: MealIngredient[];
  recipe: string[];
  prepTime: number;
  cookTime: number;
  servings: number;
  difficulty: MealDifficulty;
  /**
   * The library has no (unused) recipe in the cuisine the family chose for
   * this meal: the app offers "Create with the AI chef" instead. Holds the cuisine.
   */
  needsAI?: string;
}

export interface MockDay {
  dayIndex: number;
  dayName: string;
  date: string;
  meals: MockMeal[];
}

export interface GeneratedMealPlan {
  id: string;
  duration: number;
  weekStartDate: string;
  days: MockDay[];
}

export interface MealPlanGeneratorInput {
  preferences: MealPreferencesState;
  householdSize?: number;
  weekStartDate: string;
  pantryItems?: PantryLike[];
}

const DAY_NAMES = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

export function getStartOfWeek(date: Date = new Date()): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

export function formatDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseDateLocal(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function formatWeekRange(weekStartDate: string): string {
  const start = parseDateLocal(weekStartDate);
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  const startLabel = start.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
  const endLabel = end.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
  return tr('Week of {0} – {1}', [startLabel, endLabel]);
}

export interface RecipeRow {
  id: string;
  name: string;
  short_description: string | null;
  image_path: string | null;
  prep_time_minutes: number | null;
  cook_time_minutes: number | null;
  servings: number | null;
  cuisine: { name: string } | null;
  /** Other countries that eat this dish just as much (harees across the Gulf). */
  also?: { cuisine_name: string }[] | null;
  meal_type: { name: string } | null;
  difficulty: { name: string } | null;
  recipe_ingredients: {
    quantity: number | null;
    unit: string | null;
    ingredient: { name: string } | null;
  }[];
  recipe_steps: { step_number: number; instruction: string }[];
  protein?: number | null;
  carbs?: number | null;
  sugar?: number | string | null;
  sodium?: number | string | null;
  cholesterol?: number | string | null;
  micros_source?: string | null;
  /** Needs an overnight soak, or hours of marinating or chilling. */
  needs_ahead?: boolean | null;
  recipe_allergens?: { allergen: { name: string } | null }[];
  recipe_tags?: { tag: { name: string } | null }[];
}

/** Every cuisine a dish belongs to: its own, and the countries that eat it just as much. */
export function cuisineNames(r: Pick<RecipeRow, 'cuisine' | 'also'>): string[] {
  return [r.cuisine?.name, ...(r.also ?? []).map((a) => a.cuisine_name)].filter((n): n is string => !!n);
}
/** Is the dish one of these cuisines (names in lower case)? */
const inCuisines = (r: RecipeRow, wanted: string[]) => cuisineNames(r).some((n) => wanted.includes(n.toLowerCase()));

export const RECIPE_SELECT = `
  id,
  name,
  short_description,
  image_path,
  prep_time_minutes,
  cook_time_minutes,
  servings,
  cuisine:cuisines(name),
  also:recipe_also_cuisines(cuisine_name),
  meal_type:meal_types(name),
  difficulty:difficulties(name),
  recipe_ingredients(
    quantity,
    unit,
    ingredient:ingredients(name)
  ),
  recipe_steps(
    step_number,
    instruction
  ),
  protein,
  carbs,
  sugar,
  sodium,
  cholesterol,
  micros_source,
  needs_ahead,
  recipe_allergens(allergen:allergens(name)),
  recipe_tags(tag:tags(name))
` as const;

function ingredientNames(r: RecipeRow): string[] {
  return r.recipe_ingredients.map((ri) => ri.ingredient?.name ?? '').filter(Boolean);
}

/** True when a recipe is safe for the family's allergies and fits every chosen diet. */
export function recipeSuits(r: RecipeRow, allergies: string[], diets: string[]): boolean {
  const ingredients = ingredientNames(r);
  const allergens = (r.recipe_allergens ?? []).map((a) => a.allergen?.name ?? '').filter(Boolean);
  if (conflictsWithAllergies(ingredients, allergies, allergens)) return false;
  const tags = (r.recipe_tags ?? []).map((t) => t.tag?.name ?? '').filter(Boolean);
  return diets.every((d) => fitsDiet(d, { ingredients, tags, protein: r.protein, carbs: r.carbs, sugar: r.sugar, sodium: r.sodium, cholesterol: r.cholesterol, micros_source: r.micros_source }));
}

function normalizeDifficulty(name: string | null | undefined): MealDifficulty {
  if (!name) return 'Medium';
  const lower = name.toLowerCase();
  if (lower.startsWith('easy')) return 'Easy';
  if (lower.startsWith('hard')) return 'Hard';
  return 'Medium';
}

function mealTypeKey(name: string | null): string {
  if (!name) return 'dinner';
  const lower = name.toLowerCase();
  if (lower.startsWith('brunch')) return 'brunch';
  if (lower.startsWith('break')) return 'breakfast';
  if (lower.startsWith('lunch')) return 'lunch';
  if (lower.startsWith('dinner')) return 'dinner';
  if (lower.startsWith('snack')) return 'snack';
  return lower;
}

/** Rounds a scaled amount sensibly: 2.25 → 2.25, 412.5 → 415, 3.333 → 3.33. */
function tidy(n: number): string {
  if (n >= 100) return String(Math.round(n / 5) * 5);
  if (n >= 10) return String(Math.round(n));
  return String(+n.toFixed(2));
}

export function toMockMeal(recipe: RecipeRow, type: string, householdSize: number): MockMeal {
  // Amounts are scaled from the recipe's servings to the family's portions.
  const factor = householdSize / (recipe.servings || householdSize);
  const ingredients: MealIngredient[] = recipe.recipe_ingredients
    .map((ri) => ({
      name: ri.ingredient?.name ?? '',
      quantity: ri.quantity != null && Number(ri.quantity) > 0 ? tidy(Number(ri.quantity) * factor) : '',
      unit: ri.unit ?? '',
    }))
    .filter((i) => i.name);

  const recipeSteps: string[] = recipe.recipe_steps
    .slice()
    .sort((a, b) => a.step_number - b.step_number)
    .map((s) => s.instruction);

  return {
    id: recipe.id,
    name: recipe.name,
    type,
    description: recipe.short_description ?? '',
    image: recipe.image_path || getMealImage(recipe.name, type),
    ingredients,
    recipe: recipeSteps,
    prepTime: recipe.prep_time_minutes ?? 0,
    cookTime: recipe.cook_time_minutes ?? 0,
    servings: householdSize,
    difficulty: normalizeDifficulty(recipe.difficulty?.name),
  };
}

function shuffle<T>(arr: T[]): T[] {
  return [...arr].sort(() => Math.random() - 0.5);
}

/**
 * Builds a plan from already-loaded library recipes. Pure: shared by the
 * website and the app (mobile/src/shared is a generated copy of this file).
 */
const NEAR_MEALS: Record<string, string[]> = { brunch: ['breakfast'], snack: ['breakfast'], breakfast: ['snack'], lunch: ['dinner'], dinner: ['lunch'] };

export function buildPlanFromRecipes(all: RecipeRow[], input: MealPlanGeneratorInput): GeneratedMealPlan {
  const { preferences, householdSize = 4, weekStartDate } = input;
  const { planningDuration, mealTypes } = preferences;

  if (all.length === 0) {
    throw new Error('No recipe found.');
  }
  // Allergies and firm diets (vegetarian, gluten-free…) are never relaxed. Softer
  // wishes (high-protein, low-carb, kid-friendly) give way before a meal is left empty.
  const diets = preferences.dietaryPreferences ?? [];
  const firmDiets = diets.filter((d) => !SOFT_DIETS.includes(d.toLowerCase()));
  const strict = all.filter((r) => recipeSuits(r, preferences.allergies ?? [], diets));
  const firm = firmDiets.length === diets.length ? strict : all.filter((r) => recipeSuits(r, preferences.allergies ?? [], firmDiets));
  const allowed = strict.length ? strict : firm;
  // Foods the family would rather not eat are left out whenever something else fits.
  const dislikes = preferences.dislikes ?? [];
  const liked = dislikes.length ? allowed.filter((r) => !dislikedIngredient(ingredientNames(r), dislikes)) : allowed;
  const recipes = liked.length ? liked : allowed;
  if (recipes.length === 0) {
    throw new Error(
      'No recipes in the library match these allergies and diets yet. Try removing a diet.'
    );
  }
  const cuisinePrefs = preferences.cuisinePreferences ?? {};

  const start = parseDateLocal(weekStartDate);
  const days: MockDay[] = [];

  const byType: Record<string, RecipeRow[]> = {};
  const allTypes = mealTypes.length > 0 ? mealTypes : ['breakfast', 'lunch', 'dinner'];
  const lowerTypes = allTypes.map((t) => t.toLowerCase());

  for (const recipe of recipes) {
    const key = mealTypeKey(recipe.meal_type?.name ?? '');
    if (!byType[key]) byType[key] = [];
    byType[key].push(recipe);
  }
  const byTypeFirm: Record<string, RecipeRow[]> = {};
  for (const recipe of firm) {
    const key = mealTypeKey(recipe.meal_type?.name ?? '');
    (byTypeFirm[key] ??= []).push(recipe);
  }

  const rotationCursors: Record<string, number> = {};
  const usedIds = new Set<string>();
  // With "use pantry first", pick recipes the pantry can cover, keeping a running
  // count of what earlier meals in the plan have already used.
  const pantry = (input.pantryItems ?? []) as PantryLike[];
  const pantryFirst = !!preferences.usePantryFirst && pantry.length > 0;
  const ledger = new Ledger(pantry);
  const needsOf = (r: RecipeRow) =>
    r.recipe_ingredients
      .filter((ri) => ri.ingredient?.name)
      .map((ri) => ({ name: ri.ingredient!.name, quantity: ri.quantity != null && Number(ri.quantity) > 0 ? Number(ri.quantity) : null, unit: ri.unit ?? '' }));
  const factorOf = (r: RecipeRow) => householdSize / (r.servings || householdSize);

  for (let i = 0; i < planningDuration; i++) {
    const dayName = DAY_NAMES[i % DAY_NAMES.length];
    const date = new Date(start);
    date.setDate(date.getDate() + i);

    // A slot the library can't fill: the app offers the AI chef for it.
    const emptySlot = (type: string, cuisine: string): MockMeal => {
      const label = cuisine || type[0].toUpperCase() + type.slice(1);
      return {
      id: `needs-ai-${i}-${type}`,
      name: cuisine ? `${cuisine} ${type}` : label,
      type,
      description: cuisine ? tr('No more {0} {1} recipes in the library yet.', [cuisine, type]) : tr('No {0} recipes fit your filters yet.', [type]),
      image: getMealImage(`${cuisine} ${type}`.trim(), type),
      ingredients: [],
      recipe: [],
      prepTime: 0,
      cookTime: 0,
      servings: householdSize,
      difficulty: 'Easy',
      needsAI: label,
      };
    };

    // Brunch is a weekend meal: on Saturday and Sunday it takes the place of breakfast and lunch.
    const weekend = date.getDay() === 0 || date.getDay() === 6;
    const brunchDay = weekend && lowerTypes.includes('brunch');
    const typesToday = lowerTypes.filter((t) => (t === 'brunch' ? weekend : !(brunchDay && (t === 'breakfast' || t === 'lunch'))));
    const meals: MockMeal[] = typesToday.map((type, idx) => {
      // Only recipes of this meal type, or a nearby one (snack ↔ breakfast,
      // lunch ↔ dinner): a dinner soup is never planned as a snack.
      const near = (src: Record<string, RecipeRow[]>) => (NEAR_MEALS[type] ?? []).flatMap((t) => src[t] ?? []);
      // Every meal gets a real dish, chosen from at least 3 candidates. Candidates are
      // gathered in order until there are 3: the chosen cuisines with every diet, then
      // the chosen cuisines with only the firm diets (soft wishes like high-protein give
      // way), then a nearby meal type of the same cuisines. Allergies are never relaxed.
      const wanted = (cuisinePrefs[type] ?? []).map((c) => c.toLowerCase());
      const strictCuisine = wanted.length > 0;
      const ofCuisine = (rs: RecipeRow[]) => (strictCuisine ? rs.filter((r) => inCuisines(r, wanted)) : rs);
      const found = new Map<string, RecipeRow>();
      const gather = (rs: RecipeRow[]) => {
        ofCuisine(rs).forEach((r) => { if (!found.has(r.id)) found.set(r.id, r); });
      };
      const unusedCount = () => Array.from(found.values()).filter((r) => !usedIds.has(r.id)).length;
      for (const step of [
        () => gather(byType[type] ?? []),
        () => gather(byTypeFirm[type] ?? []),
        () => gather(near(byType)),
        () => gather(near(byTypeFirm)),
      ]) {
        if (unusedCount() >= 3) break;
        step();
      }
      let pool = Array.from(found.values());
      const fresh = pool.filter((r) => !usedIds.has(r.id));
      // Fresh dishes first; once the week has used them all, the chosen cuisines repeat.
      if (fresh.length) pool = fresh;
      // The chosen cuisines have no such meal at all: any cuisine, rather than an empty plate.
      if (pool.length === 0) pool = (byTypeFirm[type] ?? near(byTypeFirm)).filter((r) => !usedIds.has(r.id));
      if (pool.length === 0) pool = byTypeFirm[type] ?? near(byTypeFirm);
      if (pool.length === 0) return emptySlot(type, '');
      const typePool = pool;
      // Nobody cooks for hours: at most 45 minutes on weekdays, an hour at the weekend.
      // If nothing that quick is left, the quickest ones of the chosen cuisines.
      const limit = maxMinutesOn(date);
      const quick = pool.filter((r) => minutesOf(r) > 0 && minutesOf(r) <= limit);
      pool = quick.length ? quick : [...pool].sort((a, b) => (minutesOf(a) || 999) - (minutesOf(b) || 999)).slice(0, 3);
      let candidate: RecipeRow | undefined;

      let unused = pool.filter((r) => !usedIds.has(r.id));
      if (unused.length === 0 && !strictCuisine) unused = typePool.filter((r) => !usedIds.has(r.id) && minutesOf(r) > 0 && minutesOf(r) <= limit);
      if (unused.length > 0 && pantryFirst) {
        const scored = shuffle(unused).map((r) => {
          const c = checkNeeds(needsOf(r), pantry, { factor: factorOf(r), ledger });
          const usesPantry = c.lines.filter((l) => l.item && (l.status === 'enough' || l.status === 'short')).length;
          // Food close to its use-by date counts extra, so it gets eaten first.
          const usesSoon = c.lines.filter((l) => l.item && useSoon(l.item as PantryLike)).length;
          return { r, score: c.missingCount * 2 + c.shortCount - usesPantry * 0.5 - usesSoon * 2 };
        });
        scored.sort((a, b) => a.score - b.score);
        // Keep some variety: choose among the best few.
        const top = scored.slice(0, Math.min(3, scored.length));
        candidate = top[Math.floor(Math.random() * top.length)]!.r;
        checkNeeds(needsOf(candidate), pantry, { factor: factorOf(candidate), ledger, commit: true });
      } else if (unused.length > 0) {
        const shuffled = shuffle(unused);
        candidate = shuffled[0];
      } else {
        const cursor = rotationCursors[type] ?? 0;
        candidate = pool[cursor % pool.length];
        rotationCursors[type] = cursor + 1;
      }

      if (!candidate) return emptySlot(type, '');

      usedIds.add(candidate.id);
      return toMockMeal(candidate, type, householdSize);
    });

    days.push({
      dayIndex: i,
      dayName,
      date: formatDateISO(date),
      meals,
    });
  }

  return {
    id: newPlanId(),
    duration: planningDuration,
    weekStartDate: formatDateISO(start),
    days,
  };
}

/** True when a pantry item should be used within the next 4 days (or is past its date). */
function useSoon(item: PantryLike): boolean {
  if (!item.expiration_date) return false;
  const days = (new Date(`${item.expiration_date}T12:00:00`).getTime() - Date.now()) / 86_400_000;
  return days <= 4;
}

/** A random id for a plan (works on the web and on phones). */
export function newPlanId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export function normalizeMeal(meal: Record<string, unknown>): MockMeal {
  const rawIngredients = (meal.ingredients as unknown[]) ?? [];
  const ingredients: MealIngredient[] = rawIngredients.map((ing) => {
    if (typeof ing === 'string') {
      return { name: ing, quantity: '', unit: '' };
    }
    const obj = ing as Record<string, string>;
    return {
      name: obj.name ?? '',
      quantity: obj.quantity ?? '',
      unit: obj.unit ?? '',
    };
  });

  const rawRecipe = meal.recipe;
  const recipe: string[] =
    typeof rawRecipe === 'string'
      ? rawRecipe
          .split(/(?<=[.])\s+/)
          .map((s) => s.trim())
          .filter(Boolean)
      : Array.isArray(rawRecipe)
        ? (rawRecipe as string[]).map((s) => String(s))
        : [];

  const difficulty = meal.difficulty as MealDifficulty | undefined;

  return {
    id: String(meal.id ?? ''),
    name: String(meal.name ?? ''),
    type: String(meal.type ?? ''),
    description: String(meal.description ?? ''),
    image: String(meal.image ?? ''),
    ingredients,
    recipe,
    prepTime: Number(meal.prepTime ?? 0),
    cookTime: Number(meal.cookTime ?? 0),
    servings: Number(meal.servings ?? 4),
    difficulty: difficulty ?? 'Medium',
    ...(meal.needsAI ? { needsAI: String(meal.needsAI) } : {}),
  };
}

export function normalizePlan(data: Record<string, unknown>): GeneratedMealPlan {
  const rawDays = (data.days as Record<string, unknown>[]) ?? [];
  const today = getStartOfWeek();
  return {
    id: String(data.id ?? ''),
    duration: Number(data.duration ?? 0),
    weekStartDate: String(data.weekStartDate ?? formatDateISO(today)),
    days: rawDays.map((day) => ({
      dayIndex: Number(day.dayIndex ?? 0),
      dayName: String(day.dayName ?? ''),
      date: String(day.date ?? ''),
      meals: ((day.meals as Record<string, unknown>[]) ?? []).map(normalizeMeal),
    })),
  };
}

// Preferences that can be relaxed for a swap when nothing else fits. Allergies,
// halal and choices like vegetarian or vegan are never relaxed.
export const SOFT_DIETS = ['high-protein', 'low-carb', 'low-sugar', 'low-fat', 'kid-friendly', 'healthy'];
const NEAR_TYPES: Record<string, string[]> = {
  brunch: ['breakfast'],
  dinner: ['lunch'],
  lunch: ['dinner'],
  breakfast: ['snack'],
  snack: ['breakfast'],
};

/**
 * Swaps one meal of a plan for another library recipe of the same meal type
 * that suits the family's allergies and diets and isn't already in the plan.
 * When nothing fits, softer preferences are relaxed step by step and `note`
 * says what changed. Returns null when even that finds nothing.
 */
export function swapPlanMeal(
  plan: GeneratedMealPlan,
  date: string,
  type: string,
  all: RecipeRow[],
  preferences: MealPreferencesState,
  householdSize: number
): { plan: GeneratedMealPlan; note: string | null } | null {
  const used = new Set(plan.days.flatMap((d) => d.meals.map((m) => m.id)));
  const key = mealTypeKey(type);
  const allergies = preferences.allergies ?? [];
  const diets = preferences.dietaryPreferences ?? [];
  const firm = diets.filter((d) => !SOFT_DIETS.includes(d.toLowerCase()));
  const soft = diets.filter((d) => SOFT_DIETS.includes(d.toLowerCase()));
  const tiers: { types: string[]; diets: string[]; note: string | null }[] = [
    { types: [key], diets, note: null },
    ...(soft.length ? [{ types: [key], diets: firm, note: tr('Nothing {0} was left, so this one isn’t.', [soft.join(' and ').toLowerCase()]) }] : []),
    { types: [key, ...(NEAR_TYPES[key] ?? [])], diets: firm, note: tr('Picked from {0} recipes too, as no other {1} fits.', [(NEAR_TYPES[key] ?? []).join(' and '), key]) },
  ];
  // The family's chosen cuisines for this meal come first in every tier.
  const wanted = (preferences.cuisinePreferences?.[type] ?? []).map((c) => c.toLowerCase());
  for (const tier of tiers) {
    const options = all.filter(
      (r) =>
        !used.has(r.id) &&
        tier.types.includes(mealTypeKey(r.meal_type?.name ?? '')) &&
        r.recipe_ingredients.length > 0 &&
        minutesOf(r) > 0 &&
        minutesOf(r) <= maxMinutesOn(parseDateLocal(date)) &&
        recipeSuits(r, allergies, tier.diets)
    );
    const dislikes = preferences.dislikes ?? [];
    const liked = dislikes.length ? options.filter((r) => !dislikedIngredient(ingredientNames(r), dislikes)) : options;
    const pool = liked.length ? liked : options;
    const inCuisine = wanted.length ? pool.filter((r) => inCuisines(r, wanted)) : pool;
    // Never leave the chosen cuisines: if none fit, the app offers the AI chef.
    const pick = shuffle(inCuisine)[0];
    if (!pick) continue;
    const meal = toMockMeal(pick, type, householdSize);
    return {
      note: tier.note,
      plan: {
        ...plan,
        days: plan.days.map((d) =>
          d.date !== date ? d : { ...d, meals: d.meals.map((m) => (m.type === type ? meal : m)) }
        ),
      },
    };
  }
  return null;
}

/**
 * "I'm tired tonight": tonight's meal becomes a quick one (20 minutes or less, or
 * 30 if none fits) that suits the family, and the planned meal moves to the next
 * day; each later day's meal of the same kind moves one day on, and the last one
 * of the week drops off. Returns null when no quick recipe fits.
 */
export function tiredTonight(
  plan: GeneratedMealPlan,
  date: string,
  type: string,
  all: RecipeRow[],
  preferences: MealPreferencesState,
  householdSize: number
): { plan: GeneratedMealPlan; quick: MockMeal; moved: MockMeal | null } | null {
  const tonight = plan.days.find((d) => d.date === date)?.meals.find((m) => m.type === type);
  if (!tonight) return null;
  const used = new Set(plan.days.flatMap((d) => d.meals.map((m) => m.id)));
  const key = mealTypeKey(type);
  const allergies = preferences.allergies ?? [];
  const firm = (preferences.dietaryPreferences ?? []).filter((d) => !SOFT_DIETS.includes(d.toLowerCase()));
  const dislikes = preferences.dislikes ?? [];
  const wanted = (preferences.cuisinePreferences?.[type] ?? []).map((c) => c.toLowerCase());
  const minutes = (r: RecipeRow) => (r.prep_time_minutes ?? 0) + (r.cook_time_minutes ?? 0);
  let pick: RecipeRow | undefined;
  for (const limit of [20, 30]) {
    const options = all.filter(
      (r) =>
        !used.has(r.id) &&
        [key, ...(NEAR_TYPES[key] ?? [])].includes(mealTypeKey(r.meal_type?.name ?? '')) &&
        r.recipe_ingredients.length > 0 &&
        minutes(r) > 0 &&
        minutes(r) <= limit &&
        recipeSuits(r, allergies, firm) &&
        !(dislikes.length && dislikedIngredient(ingredientNames(r), dislikes))
    );
    const inCuisine = wanted.length ? options.filter((r) => inCuisines(r, wanted)) : [];
    pick = wanted.length ? shuffle(inCuisine)[0] : shuffle(options)[0];
    if (pick) break;
  }
  if (!pick) return null;
  const quick = toMockMeal(pick, type, householdSize);
  let carry: MockMeal | null = tonight;
  let moved: MockMeal | null = null;
  const days = plan.days.map((d) => {
    if (d.date === date) return { ...d, meals: d.meals.map((m) => (m.type === type ? quick : m)) };
    if (d.date > date && carry) {
      const here = d.meals.find((m) => m.type === type);
      if (!here) return d;
      const next: MockMeal = carry;
      if (!moved) moved = next;
      carry = here;
      return { ...d, meals: d.meals.map((m) => (m.type === type ? next : m)) };
    }
    return d;
  });
  return { plan: { ...plan, days }, quick, moved };
}

/** Ids of library meals saved before their recipe had ingredients. */
export function mealsMissingIngredients(plan: GeneratedMealPlan): string[] {
  // Only library recipes (uuid ids): placeholders such as "needs-ai-…" have nothing to fetch.
  const ids = plan.days.flatMap((d) => d.meals).filter((m) => !m.ingredients.length && /^[0-9a-f-]{36}$/i.test(m.id ?? '')).map((m) => m.id);
  return Array.from(new Set(ids));
}

/**
 * Fills those meals from the recipe library (scaled to the meal's servings).
 * Returns true when something changed, so the caller can save the plan.
 */
export function fillMissingIngredients(plan: GeneratedMealPlan, recipes: RecipeRow[]): boolean {
  const byId = new Map(recipes.map((r) => [r.id, r]));
  let changed = false;
  for (const day of plan.days) {
    day.meals = day.meals.map((m) => {
      const r = byId.get(m.id);
      if (m.ingredients.length || !r || !r.recipe_ingredients.length) return m;
      changed = true;
      const fresh = toMockMeal(r, m.type, m.servings || r.servings || 2);
      return { ...m, ingredients: fresh.ingredients, recipe: m.recipe.length ? m.recipe : fresh.recipe };
    });
  }
  return changed;
}

/**
 * Supabase returns at most 1,000 rows per request. This keeps asking for the
 * next page until it has everything. `page(from, to)` must use a stable order.
 */
export async function fetchAllPages<T>(
  page: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>,
  size = 1000
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += size) {
    const { data, error } = await page(from, from + size - 1);
    if (error) throw new Error(error.message);
    const batch = (data ?? []) as T[];
    rows.push(...batch);
    if (batch.length < size) return rows;
  }
}

/**
 * Fixes a saved plan made before the planner's checks were stricter: a library
 * recipe planned in the wrong kind of slot (a dinner soup as a snack) or one that
 * no longer fits the family's allergies and diets is swapped for a library recipe
 * that does, or becomes an empty slot the AI chef can fill. Past days stay as
 * they were. Meals written by the AI chef are not touched.
 */
export function repairPlan(
  plan: GeneratedMealPlan,
  all: RecipeRow[],
  preferences: MealPreferencesState,
  householdSize: number,
  today: string,
): { plan: GeneratedMealPlan; changed: number } {
  const byId = new Map(all.map((r) => [r.id, r]));
  const allergies = preferences.allergies ?? [];
  const firm = (preferences.dietaryPreferences ?? []).filter((d) => !SOFT_DIETS.includes(d.toLowerCase()));
  let next = plan;
  let changed = 0;
  for (const day of plan.days) {
    if (day.date < today) continue;
    for (const m of day.meals) {
      const r = byId.get(m.id);
      if (!r || m.needsAI) continue;
      const kind = mealTypeKey(r.meal_type?.name ?? '');
      const slot = mealTypeKey(m.type);
      const rightSlot = kind === slot || (NEAR_TYPES[slot] ?? []).includes(kind);
      if (rightSlot && recipeSuits(r, allergies, firm)) continue;
      const res = swapPlanMeal(next, day.date, m.type, all, preferences, householdSize);
      if (res) {
        next = res.plan;
      } else {
        const cuisine = (preferences.cuisinePreferences?.[m.type] ?? []).join(' or ');
        const label = cuisine || m.type[0].toUpperCase() + m.type.slice(1);
        const empty: MockMeal = {
          ...m,
          id: `needs-ai-${day.date}-${m.type}`,
          name: cuisine ? `${cuisine} ${m.type}` : label,
          description: tr('No {0} recipes fit your filters yet.', [m.type]),
          ingredients: [],
          recipe: [],
          prepTime: 0,
          cookTime: 0,
          needsAI: label,
        };
        next = { ...next, days: next.days.map((d) => (d.date !== day.date ? d : { ...d, meals: d.meals.map((x) => (x.type === m.type ? empty : x)) })) };
      }
      changed++;
    }
  }
  return { plan: next, changed };
}

/** When each meal of the day usually ends (minutes after midnight, the family's own clock). */
const MEAL_TIMES: { type: string; until: number }[] = [
  { type: 'breakfast', until: 10 * 60 + 30 },
  { type: 'lunch', until: 15 * 60 },
  { type: 'snack', until: 17 * 60 },
  { type: 'dinner', until: 21 * 60 + 30 },
];

/**
 * The meal that matters right now on the phone's own clock: breakfast in the
 * morning, lunch at midday, the snack in the afternoon, dinner in the evening,
 * and tomorrow's breakfast late at night. Empty AI chef slots are skipped.
 */
export function mealForNow(
  plan: { days: { date: string; meals: MockMeal[] }[] } | null | undefined,
  now: Date = new Date(),
): { meal: MockMeal; date: string; when: 'breakfast' | 'lunch' | 'snack' | 'dinner' | 'tomorrow' } | null {
  if (!plan) return null;
  const today = formatDateISO(now);
  const tomorrowDate = new Date(now);
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const tomorrow = formatDateISO(tomorrowDate);
  const minutes = now.getHours() * 60 + now.getMinutes();
  const start = MEAL_TIMES.findIndex((t) => minutes < t.until);
  const real = (date: string) => (plan.days.find((d) => d.date === date)?.meals ?? []).filter((m) => !m.needsAI);
  if (start >= 0) {
    const meals = real(today);
    for (const slot of MEAL_TIMES.slice(start)) {
      const m = meals.find((x) => x.type === slot.type);
      if (m) return { meal: m, date: today, when: slot.type as 'breakfast' | 'lunch' | 'snack' | 'dinner' };
    }
  }
  const next = real(tomorrow);
  for (const slot of MEAL_TIMES) {
    const m = next.find((x) => x.type === slot.type);
    if (m) return { meal: m, date: tomorrow, when: 'tomorrow' };
  }
  return null;
}

/** The heading for mealForNow's meal. */
export function mealForNowLabel(when: 'breakfast' | 'lunch' | 'snack' | 'dinner' | 'tomorrow', type: string): string {
  if (when === 'tomorrow') return tr('TOMORROW · {0}', [tr(type[0].toUpperCase() + type.slice(1)).toUpperCase()]);
  return when === 'breakfast' ? tr('THIS MORNING’S BREAKFAST') : when === 'lunch' ? tr('TODAY’S LUNCH') : when === 'snack' ? tr('AFTERNOON SNACK') : tr('TONIGHT’S DINNER');
}

/**
 * Turns an error sent by a server function into a message for families.
 * Server texts that talk about the service behind new recipes are replaced by
 * plain Firdam wording (an English key: callers translate it with tr).
 */
export function serverMessage(msg: string | null | undefined, fallback: string): string {
  if (!msg) return fallback;
  if (/run out of credit|not set up/i.test(msg)) return 'New meal plans are unavailable right now';
  if (/\bbusy\b/i.test(msg)) return 'Firdam is busy';
  if (/used .*\bswaps\b/i.test(msg)) return 'No new swaps left this month';
  if (/used .*\bplans\b/i.test(msg)) return 'No new plans left this month';
  if (/\bAI\b|OpenAI/.test(msg)) return fallback;
  return msg;
}
