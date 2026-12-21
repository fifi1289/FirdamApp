// GENERATED from features/kitchen-setup/cook-guide.ts by mobile/scripts/sync-shared.mjs — do not edit here.
/**
 * "Cook with what I have", guided: pick the meals, say what you have (or skip), pick
 * cuisines (or skip), then get 3 ideas per meal. Shared by firdam.com and the app.
 * Pure: the screens give it recipes already filtered for the family's allergies.
 */

export const GUIDE_MEALS = ['breakfast', 'brunch', 'lunch', 'dinner', 'snack', 'dessert', 'drink'] as const;
export type GuideMeal = (typeof GUIDE_MEALS)[number];
export const GUIDE_MEAL_LABEL: Record<GuideMeal, string> = {
  breakfast: 'Breakfast',
  brunch: 'Brunch',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snack: 'Snack',
  dessert: 'Dessert',
  drink: 'Drink',
};

/** Quick picks for "what do you have?". Names are the English food names used in recipes. */
export const HAVE_CHOICES = [
  'Chicken', 'Beef', 'Lamb', 'Minced meat', 'Fish', 'Eggs', 'Rice', 'Pasta', 'Couscous', 'Bread', 'Flour',
  'Potatoes', 'Tomatoes', 'Onions', 'Carrots', 'Zucchini', 'Eggplant', 'Spinach', 'Bell peppers',
  'Lentils', 'Chickpeas', 'Cheese', 'Yogurt', 'Milk', 'Dates', 'Bananas', 'Apples', 'Oats',
] as const;

/** Which guide meal a library recipe belongs to, from its meal type name ("Dinner", "Dessert", "Drink"…). */
export function guideMealOf(mealTypeName: string | null | undefined, dessert = false): GuideMeal | null {
  const s = (mealTypeName ?? '').toLowerCase();
  if (dessert || s.includes('dessert')) return 'dessert';
  if (s.includes('drink')) return 'drink';
  if (s.includes('breakfast') || s.includes('brunch')) return 'breakfast';
  if (s.includes('lunch')) return 'lunch';
  if (s.includes('dinner')) return 'dinner';
  if (s.includes('snack')) return 'snack';
  return null;
}

/**
 * Brunch is a category of recipes, not a meal of its own: dishes tagged Brunch or Weekend,
 * and breakfast dishes that take 20 minutes or more (shakshuka, msemen), not a quick toast.
 */
export function isBrunch(mealTypeName: string | null | undefined, tags: string[], minutes: number): boolean {
  if (tags.some((t) => /^(brunch|weekend)$/i.test(t.trim()))) return true;
  return /breakfast/i.test(mealTypeName ?? '') && minutes >= 20;
}

export interface GuideCandidate {
  key: string;
  name: string;
  meal: GuideMeal | null;
  /** Also shown for "Brunch" (see isBrunch). */
  brunch?: boolean;
  cuisine: string | null;
  minutes: number;
  /** From the pantry check, when "what I have" was answered: 0 = has everything. */
  toBuy?: number;
  /** How many of the foods you named it uses. */
  uses?: number;
  usesExpiring?: boolean;
}

export interface GuideAnswers {
  meals: GuideMeal[];
  /** Foods named in step 2. Empty = skipped. */
  have: string[];
  /** Cuisines picked in step 3. Empty = skipped (the family's usual cuisines are preferred instead). */
  cuisines: string[];
  /** The family's cuisines from setup, used when step 3 is skipped. */
  usualCuisines?: string[];
}

/** The dish's own name without brackets, so "Harira" and "Harira (lamb soup)" don't both show. */
const base = (s: string) => s.toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z]/g, '');

/** A stable shuffle, so "Show 3 others" changes the list but the same round gives the same ideas. */
function jitter(key: string, round: number): number {
  let h = 2166136261 ^ round;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return ((h >>> 0) % 1000) / 1000;
}

/** Cupboard basics every kitchen has (with salt and spices): never listed as "to buy" in ideas. */
const ASSUMED = /\b(oil|sugar|icing sugar|salt|pepper|water|flour)\b/i;
export function assumedStaple(name: string): boolean {
  return ASSUMED.test(name) && !/\b(peppers?\b.*(bell|red|green|sweet)|bell|chil+i)/i.test(name);
}

/** Lower is better. */
function rank(c: GuideCandidate, a: GuideAnswers, round: number): number {
  let s = 0;
  if (a.have.length) {
    s -= (c.uses ?? 0) * 3;
    s += (c.toBuy ?? 6) * 2;
    if (c.usesExpiring) s -= 2;
  }
  const liked = a.cuisines.length ? a.cuisines : a.usualCuisines ?? [];
  if (liked.length && c.cuisine && liked.includes(c.cuisine)) s -= a.cuisines.length ? 0 : 5;
  if (c.minutes > 0 && c.minutes <= 30) s -= 0.5;
  return s + jitter(c.key, round) * 2.5;
}

/**
 * Up to `perMeal` ideas for each meal asked for. With named foods, a recipe must use at least
 * one of them and need at most 4 things to buy; with cuisines picked, only those cuisines.
 * `round` > 0 gives the next ideas ("Show 3 others").
 */
export function pickIdeas(all: GuideCandidate[], a: GuideAnswers, round = 0, perMeal = 3): Record<GuideMeal, GuideCandidate[]> {
  const out = {} as Record<GuideMeal, GuideCandidate[]>;
  const seen = new Set<string>();
  for (const meal of a.meals) {
    // Never an empty meal when there is something to cook: the rules loosen one at a time,
    // first how much there is to buy, then the cuisines. A dish always uses something you have.
    const ofMeal = all.filter((c) => (meal === 'brunch' ? c.brunch : c.meal === meal));
    const inCuisine = (c: GuideCandidate) => !a.cuisines.length || (c.cuisine != null && a.cuisines.includes(c.cuisine));
    const uses = (c: GuideCandidate, maxToBuy: number) => !a.have.length || ((c.uses ?? 0) > 0 && (c.toBuy ?? 99) <= maxToBuy);
    let pool: GuideCandidate[] = [];
    for (const [cuisineRule, maxToBuy] of [[true, 4], [true, 7], [false, 4], [false, 7], [false, 99]] as const) {
      pool = ofMeal.filter((c) => (!cuisineRule || inCuisine(c)) && uses(c, maxToBuy));
      if (pool.length >= perMeal) break;
    }
    pool.sort((x, y) => rank(x, a, round) - rank(y, a, round));
    // Skip the ideas shown in earlier rounds while there are enough others.
    const start = Math.min(round * perMeal, Math.max(0, pool.length - perMeal));
    const picked: GuideCandidate[] = [];
    const cuisinesUsed = new Map<string, number>();
    for (const c of [...pool.slice(start), ...pool.slice(0, start)]) {
      if (picked.length >= perMeal) break;
      const b = base(c.name);
      if (seen.has(b)) continue;
      // Variety: at most 2 from one cuisine unless the family picked a single cuisine.
      const n = cuisinesUsed.get(c.cuisine ?? '') ?? 0;
      if (a.cuisines.length !== 1 && n >= 2 && pool.length > perMeal * 2) continue;
      picked.push(c);
      seen.add(b);
      cuisinesUsed.set(c.cuisine ?? '', n + 1);
    }
    out[meal] = picked;
  }
  return out;
}

/** How many of the named foods a recipe's ingredients use. `same` decides if two food names match. */
export function countUses(ingredients: string[], have: string[], same: (a: string, b: string) => boolean): number {
  return have.filter((h) => ingredients.some((i) => same(h, i))).length;
}
