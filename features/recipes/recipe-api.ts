'use client';

import { fetchAllPages } from '@/features/meals/plan-core';
import { addRecipeDetailTranslations } from '@/features/recipes/recipe-i18n';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { getMealImage } from '@/features/meals/meal-images';
import type { UserRecipe } from '@/types/database';
import { detectAllergens, ruleForAllergy } from '@/lib/recipes/allergens';
import { tr } from '@/lib/i18n';

export type RecipeSource = 'catalog' | 'mine' | 'community';
export type MealTypeKey = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export type Difficulty = 'Easy' | 'Medium' | 'Hard';

export interface RecipeSummary {
  /** Route key: "c-<uuid>" for library recipes, "u-<uuid>" for user recipes. */
  key: string;
  id: string;
  source: RecipeSource;
  name: string;
  description: string | null;
  cuisine: string | null;
  mealType: MealTypeKey;
  /** In the Dessert category (planned as a snack when added to a plan). */
  dessert?: boolean;
  /** The library's own meal type name ("Drink", "Homemade basics"…), when there is one. */
  mealTypeName?: string | null;
  difficulty: Difficulty;
  prepMinutes: number;
  cookMinutes: number;
  servings: number;
  image: string;
  calories: number | null;
  author?: string | null;
  isOwn?: boolean;
}

export interface RecipeIngredientLine {
  name: string;
  quantity: number | null;
  unit: string;
  optional?: boolean;
  notes?: string | null;
}

export interface RecipeDetail extends RecipeSummary {
  ingredients: RecipeIngredientLine[];
  steps: { text: string; minutes: number | null }[];
  tips: string[];
  equipment: string[];
  tags: string[];
  allergens: string[];
  nutrition: { label: string; value: number; unit: string }[];
  storage: string | null;
  reheating: string | null;
  needsAhead?: boolean;
  isPublic?: boolean;
  userRecipe?: UserRecipe;
}

export function mealTypeKey(name: string | null | undefined): MealTypeKey {
  const n = (name ?? '').toLowerCase();
  if (n.startsWith('break')) return 'breakfast';
  if (n.startsWith('lunch')) return 'lunch';
  if (n.startsWith('snack') || n.startsWith('dessert')) return 'snack';
  return 'dinner';
}

function difficultyOf(name: string | null | undefined): Difficulty {
  const n = (name ?? '').toLowerCase();
  if (n.startsWith('easy')) return 'Easy';
  if (n.startsWith('hard')) return 'Hard';
  return 'Medium';
}

const SUMMARY_SELECT = `
  id, name, short_description, image_path, prep_time_minutes, cook_time_minutes, servings, calories,
  cuisine:cuisines(name), meal_type:meal_types(name), difficulty:difficulties(name)
` as const;

interface CatalogRow {
  id: string;
  name: string;
  short_description: string | null;
  image_path: string | null;
  prep_time_minutes: number | null;
  cook_time_minutes: number | null;
  servings: number | null;
  calories: number | null;
  cuisine: { name: string } | null;
  meal_type: { name: string } | null;
  difficulty: { name: string } | null;
}

function catalogSummary(r: CatalogRow): RecipeSummary {
  const mealType = mealTypeKey(r.meal_type?.name);
  return {
    key: `c-${r.id}`,
    id: r.id,
    source: 'catalog',
    name: r.name,
    description: r.short_description,
    cuisine: r.cuisine?.name ?? null,
    mealType,
    dessert: (r.meal_type?.name ?? '').toLowerCase() === 'dessert',
    mealTypeName: r.meal_type?.name ?? null,
    difficulty: difficultyOf(r.difficulty?.name),
    prepMinutes: r.prep_time_minutes ?? 0,
    cookMinutes: r.cook_time_minutes ?? 0,
    servings: r.servings ?? 4,
    image: r.image_path || getMealImage(r.name, mealType),
    calories: r.calories != null ? Number(r.calories) : null,
  };
}

export function userSummary(r: UserRecipe, currentUserId: string | null): RecipeSummary {
  const own = r.user_id === currentUserId;
  return {
    key: `u-${r.id}`,
    id: r.id,
    source: own ? 'mine' : 'community',
    name: r.name,
    description: r.description,
    cuisine: r.cuisine,
    mealType: r.meal_type,
    difficulty: r.difficulty,
    prepMinutes: r.prep_minutes,
    cookMinutes: r.cook_minutes,
    servings: r.servings,
    image: r.image_url || getMealImage(r.name, r.meal_type),
    calories: null,
    author: r.author_name,
    isOwn: own,
  };
}

export async function fetchAllRecipes(): Promise<{ recipes: RecipeSummary[]; userId: string | null }> {
  const supabase = createSupabaseBrowserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const [catalog, mine] = await Promise.all([
    // Only recipes with ingredients (the rest are still being written), every page.
    fetchAllPages<CatalogRow>((from, to) =>
      supabase
        .from('recipes')
        .select(`${SUMMARY_SELECT}, has_ingredients:recipe_ingredients!inner(display_order)`)
        .eq('is_active', true)
        // Never shown before its photo is ready.
        .not('image_path', 'is', null)
        .order('name')
        .order('id')
        .range(from, to)
    ).catch((e: Error) => {
      console.error('Failed to load recipes:', e.message);
      return [] as CatalogRow[];
    }),
    supabase.from('user_recipes').select('*').order('created_at', { ascending: false }),
  ]);
  if (mine.error) console.error('Failed to load user recipes:', mine.error.message);
  const recipes = [
    ...((mine.data ?? []) as UserRecipe[]).map((r) => userSummary(r, user?.id ?? null)),
    ...catalog.map(catalogSummary),
  ];
  return { recipes, userId: user?.id ?? null };
}

const DETAIL_SELECT = `
  id, name, short_description, long_description, image_path, prep_time_minutes, cook_time_minutes,
  servings, calories, protein, carbs, fat, fiber, sugar, sodium, cholesterol,
  storage_instructions, reheating_instructions, needs_ahead,
  cuisine:cuisines(name), meal_type:meal_types(name), difficulty:difficulties(name),
  recipe_ingredients(quantity, unit, optional, display_order, notes, ingredient:ingredients(name)),
  recipe_steps(step_number, instruction, estimated_minutes),
  recipe_tips(tip, display_order),
  recipe_equipment(equipment, display_order),
  recipe_tags(tag:tags(name)),
  recipe_allergens(allergen:allergens(name))
` as const;

interface DetailRow extends CatalogRow {
  long_description: string | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
  fiber: number | null;
  sugar: number | null;
  sodium: number | null;
  cholesterol: number | null;
  storage_instructions: string | null;
  reheating_instructions: string | null;
  needs_ahead?: boolean | null;
  recipe_ingredients: {
    quantity: number | null;
    unit: string | null;
    optional: boolean | null;
    display_order: number | null;
    notes: string | null;
    ingredient: { name: string } | null;
  }[];
  recipe_steps: { step_number: number; instruction: string; estimated_minutes: number | null }[];
  recipe_tips: { tip: string; display_order: number | null }[];
  recipe_equipment: { equipment: string; display_order: number | null }[];
  recipe_tags: { tag: { name: string } | null }[];
  recipe_allergens: { allergen: { name: string } | null }[];
}

const NUTRITION: { key: keyof DetailRow; label: string; unit: string }[] = [
  { key: 'calories', label: 'Calories', unit: 'kcal' },
  { key: 'protein', label: 'Protein', unit: 'g' },
  { key: 'carbs', label: 'Carbs', unit: 'g' },
  { key: 'fat', label: 'Fat', unit: 'g' },
  { key: 'fiber', label: 'Fibre', unit: 'g' },
  { key: 'sugar', label: 'Sugar', unit: 'g' },
  { key: 'sodium', label: 'Sodium', unit: 'mg' },
];

/** Tagged allergens plus any detected from ingredients, without duplicates (e.g. "Milk" and "Dairy"). */
function mergeAllergens(tagged: string[], ingredients: string[]): string[] {
  const out = new Map<string, string>();
  for (const t of tagged) out.set(ruleForAllergy(t)?.name ?? t, t);
  for (const d of Array.from(detectAllergens(ingredients.filter(Boolean)))) if (!out.has(d)) out.set(d, d);
  return Array.from(out.values());
}

export async function fetchRecipe(key: string): Promise<RecipeDetail | null> {
  const supabase = createSupabaseBrowserClient();
  const id = key.slice(2);
  if (key.startsWith('u-')) {
    const [{ data }, { data: auth }] = await Promise.all([
      supabase.from('user_recipes').select('*').eq('id', id).maybeSingle(),
      supabase.auth.getUser(),
    ]);
    if (!data) return null;
    const r = data as UserRecipe;
    return {
      ...userSummary(r, auth.user?.id ?? null),
      ingredients: (r.ingredients ?? []).map((i) => ({
        name: i.name,
        quantity: i.quantity !== '' && !Number.isNaN(Number(i.quantity)) ? Number(i.quantity) : null,
        unit: i.unit || (Number.isNaN(Number(i.quantity)) ? i.quantity : ''),
      })),
      steps: (r.steps ?? []).map((text) => ({ text, minutes: null })),
      tips: r.tips ? [r.tips] : [],
      equipment: [],
      tags: [],
      allergens: Array.from(detectAllergens((r.ingredients ?? []).map((i) => i.name))),
      nutrition: [],
      storage: null,
      reheating: null,
      isPublic: r.is_public,
      userRecipe: r,
    };
  }

  const { data, error } = await supabase.from('recipes').select(DETAIL_SELECT).eq('id', id).maybeSingle();
  if (error || !data) return null;
  const r = data as unknown as DetailRow;
  const detail: RecipeDetail = {
    ...catalogSummary(r),
    description: r.short_description ?? r.long_description,
    ingredients: r.recipe_ingredients
      .slice()
      .sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0))
      .filter((i) => i.ingredient?.name)
      .map((i) => ({
        name: i.ingredient!.name,
        quantity: i.quantity != null && Number(i.quantity) > 0 ? Number(i.quantity) : null,
        unit: i.unit ?? '',
        optional: i.optional ?? false,
        notes: i.notes,
      })),
    steps: r.recipe_steps
      .slice()
      .sort((a, b) => a.step_number - b.step_number)
      .map((s) => ({ text: s.instruction, minutes: s.estimated_minutes })),
    tips: r.recipe_tips
      .slice()
      .sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0))
      .map((t) => t.tip),
    equipment: r.recipe_equipment
      .slice()
      .sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0))
      .map((e) => e.equipment),
    tags: r.recipe_tags.map((t) => t.tag?.name).filter(Boolean) as string[],
    allergens: mergeAllergens(
      r.recipe_allergens.map((a) => a.allergen?.name).filter(Boolean) as string[],
      r.recipe_ingredients.map((i) => i.ingredient?.name ?? '')
    ),
    nutrition: NUTRITION.filter((n) => r[n.key] != null).map((n) => ({
      label: n.label,
      value: Number(r[n.key]),
      unit: n.unit,
    })),
    storage: r.storage_instructions,
    reheating: r.reheating_instructions,
    needsAhead: !!r.needs_ahead,
  };
  // French / Arabic steps, tips and notes for this recipe (English stays if there are none yet).
  await addRecipeDetailTranslations(r.id, {
    steps: detail.steps.map((x) => x.text),
    tips: detail.tips,
    equipment: detail.equipment,
    long: r.long_description,
    storage: r.storage_instructions,
    reheating: r.reheating_instructions,
  }).catch(() => {});
  return detail;
}

/** Scales a quantity and formats it nicely (e.g. 1.5 → "1½"). */
export function formatScaled(quantity: number | null, factor: number): string {
  if (quantity == null) return '';
  const v = quantity * factor;
  const whole = Math.floor(v);
  const frac = v - whole;
  const fractions: [number, string][] = [
    [0.125, '⅛'],
    [0.25, '¼'],
    [0.333, '⅓'],
    [0.5, '½'],
    [0.667, '⅔'],
    [0.75, '¾'],
  ];
  if (v >= 10 || frac < 0.06) return String(Math.round(v));
  if (frac > 0.94) return String(whole + 1);
  const match = fractions.find(([f]) => Math.abs(frac - f) < 0.06);
  if (match) return `${whole > 0 ? whole : ''}${match[1]}`;
  return v.toFixed(1).replace(/\.0$/, '');
}

export function totalMinutes(r: Pick<RecipeSummary, 'prepMinutes' | 'cookMinutes'>): number {
  return (r.prepMinutes || 0) + (r.cookMinutes || 0);
}

export function formatDuration(mins: number): string {
  if (mins < 60) return tr('{0} min', [mins]);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? tr('{0} h {1} min', [h, m]) : tr('{0} h', [h]);
}

/** Ingredient names for every recipe, keyed by route key — used by "Cook with what I have". */
export async function fetchRecipeIngredientIndex(): Promise<Map<string, { name: string; optional: boolean }[]>> {
  const supabase = createSupabaseBrowserClient();
  const [catalog, mine] = await Promise.all([
    fetchAllPages((from, to) =>
      supabase
        .from('recipes')
        .select('id, recipe_ingredients(optional, ingredient:ingredients(name))')
        .eq('is_active', true)
        .not('image_path', 'is', null)
        .order('id')
        .range(from, to)
    ).then((data) => ({ data })),
    supabase.from('user_recipes').select('id, ingredients'),
  ]);
  const index = new Map<string, { name: string; optional: boolean }[]>();
  type Row = { id: string; recipe_ingredients: { optional: boolean | null; ingredient: { name: string } | null }[] };
  for (const r of (catalog.data ?? []) as unknown as Row[]) {
    index.set(
      `c-${r.id}`,
      (r.recipe_ingredients ?? [])
        .filter((i) => i.ingredient?.name)
        .map((i) => ({ name: i.ingredient!.name, optional: !!i.optional }))
    );
  }
  for (const r of (mine.data ?? []) as { id: string; ingredients: { name: string }[] | null }[]) {
    index.set(
      `u-${r.id}`,
      (r.ingredients ?? []).filter((i) => i.name?.trim()).map((i) => ({ name: i.name, optional: false }))
    );
  }
  return index;
}

export interface RecipeFacts {
  ingredients: string[];
  allergens: string[];
  tags: string[];
  protein: number | null;
  carbs: number | null;
  sugar: number | null;
  sodium: number | null;
  cholesterol: number | null;
  micros_source: string | null;
}

/** Ingredients, allergen tags and diet info for every recipe — used by the allergy and diet filters. */
export async function fetchRecipeFacts(): Promise<Map<string, RecipeFacts>> {
  const supabase = createSupabaseBrowserClient();
  const [catalog, mine] = await Promise.all([
    fetchAllPages((from, to) =>
      supabase
        .from('recipes')
        .select('id, protein, carbs, sugar, sodium, cholesterol, micros_source, recipe_ingredients(ingredient:ingredients(name)), recipe_allergens(allergen:allergens(name)), recipe_tags(tag:tags(name))')
        .eq('is_active', true)
        .not('image_path', 'is', null)
        .order('id')
        .range(from, to)
    ).then((data) => ({ data })),
    supabase.from('user_recipes').select('id, ingredients'),
  ]);
  type Row = {
    id: string;
    protein: number | null;
    carbs: number | null;
    sugar: number | null;
    sodium: number | null;
    cholesterol: number | null;
    micros_source: string | null;
    recipe_ingredients: { ingredient: { name: string } | null }[] | null;
    recipe_allergens: { allergen: { name: string } | null }[] | null;
    recipe_tags: { tag: { name: string } | null }[] | null;
  };
  const facts = new Map<string, RecipeFacts>();
  for (const r of (catalog.data ?? []) as unknown as Row[]) {
    facts.set(`c-${r.id}`, {
      ingredients: (r.recipe_ingredients ?? []).map((i) => i.ingredient?.name ?? '').filter(Boolean),
      allergens: (r.recipe_allergens ?? []).map((a) => a.allergen?.name ?? '').filter(Boolean),
      tags: (r.recipe_tags ?? []).map((t) => t.tag?.name ?? '').filter(Boolean),
      protein: r.protein != null ? Number(r.protein) : null,
      carbs: r.carbs != null ? Number(r.carbs) : null,
      sugar: r.sugar != null ? Number(r.sugar) : null,
      sodium: r.sodium != null ? Number(r.sodium) : null,
      cholesterol: r.cholesterol != null ? Number(r.cholesterol) : null,
      micros_source: r.micros_source,
    });
  }
  for (const r of (mine.data ?? []) as { id: string; ingredients: { name: string }[] | null }[]) {
    facts.set(`u-${r.id}`, {
      ingredients: (r.ingredients ?? []).map((i) => i.name).filter(Boolean),
      allergens: [],
      tags: [],
      protein: null,
      carbs: null,
      sugar: null,
      sodium: null,
      cholesterol: null,
      micros_source: null,
    });
  }
  return facts;
}

export interface RecipeNeeds {
  servings: number;
  ingredients: { name: string; quantity: number | null; unit: string; optional: boolean }[];
}

/** Ingredient amounts for every recipe — used to compare with the pantry. */
export async function fetchRecipeNeeds(): Promise<Map<string, RecipeNeeds>> {
  const supabase = createSupabaseBrowserClient();
  const [catalog, mine] = await Promise.all([
    fetchAllPages((from, to) =>
      supabase
        .from('recipes')
        .select('id, servings, recipe_ingredients(quantity, unit, optional, ingredient:ingredients(name))')
        .eq('is_active', true)
        .not('image_path', 'is', null)
        .order('id')
        .range(from, to)
    ).then((data) => ({ data })),
    supabase.from('user_recipes').select('id, servings, ingredients'),
  ]);
  type Row = {
    id: string;
    servings: number | null;
    recipe_ingredients: { quantity: number | null; unit: string | null; optional: boolean | null; ingredient: { name: string } | null }[] | null;
  };
  const out = new Map<string, RecipeNeeds>();
  for (const r of (catalog.data ?? []) as unknown as Row[]) {
    out.set(`c-${r.id}`, {
      servings: r.servings || 4,
      ingredients: (r.recipe_ingredients ?? [])
        .filter((i) => i.ingredient?.name)
        .map((i) => ({
          name: i.ingredient!.name,
          quantity: i.quantity != null && Number(i.quantity) > 0 ? Number(i.quantity) : null,
          unit: i.unit ?? '',
          optional: !!i.optional,
        })),
    });
  }
  for (const r of (mine.data ?? []) as { id: string; servings: number | null; ingredients: { name: string; quantity: string; unit: string }[] | null }[]) {
    out.set(`u-${r.id}`, {
      servings: r.servings || 4,
      ingredients: (r.ingredients ?? [])
        .filter((i) => i.name?.trim())
        .map((i) => {
          const q = parseFloat(i.quantity);
          return { name: i.name, quantity: Number.isFinite(q) && q > 0 ? q : null, unit: i.unit ?? '', optional: false };
        }),
    });
  }
  return out;
}
