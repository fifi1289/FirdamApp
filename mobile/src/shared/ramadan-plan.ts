// GENERATED from features/ramadan/ramadan-plan.ts by mobile/scripts/sync-shared.mjs — do not edit here.
import { SOFT_DIETS, minutesOf, recipeSuits, toMockMeal, type GeneratedMealPlan, type RecipeRow } from './plan-core';
import { RAMADAN_STARTS } from './makeup-core';

/**
 * Ramadan meal plan: suhoor, and for iftar the courses the family chose
 * (dates and a drink, soup, starter or salad, main, dessert), for every day. Built from the recipes marked good for suhoor or
 * iftar, safe for the family's allergies and diets, in their chosen cuisines
 * when there are enough (any cuisine otherwise, so no day is ever empty).
 * Deterministic for a family and a year, so the website and the app show the
 * same plan; swaps are kept by the caller. Shared by both (sync-shared.mjs).
 */

export type RamadanSlot = 'suhoor' | 'drink' | 'soup' | 'starter' | 'main' | 'dessert';
/** The iftar courses a family can choose (suhoor is always planned). */
export type IftarCourse = Exclude<RamadanSlot, 'suhoor'>;
export const RAMADAN_SLOTS: { key: RamadanSlot; label: string }[] = [
  { key: 'suhoor', label: 'Suhoor' },
  { key: 'drink', label: 'Dates and a drink' },
  { key: 'soup', label: 'Soup' },
  { key: 'starter', label: 'Starter or salad' },
  { key: 'main', label: 'Main' },
  { key: 'dessert', label: 'Dessert' },
];
export const IFTAR_COURSES: IftarCourse[] = ['drink', 'soup', 'starter', 'main', 'dessert'];

/** Recipe ids marked for each meal (recipe_enrichment). */
export interface RamadanFlags {
  suhoor: Set<string>;
  iftar: Set<string>;
  makeAhead: Set<string>;
}

export interface RamadanFamily {
  allergies: string[];
  diets: string[];
  cuisines: string[];
  dislikes?: string[];
  /** 'diabetes' | 'blood-pressure' | 'pregnant' (see RAMADAN_HEALTH). */
  health?: string[];
  /** Suhoor with protein and slow energy (on unless turned off). */
  balancedSuhoor?: boolean;
}

export type RamadanDay = { day: number; date: string } & Record<RamadanSlot, RecipeRow | null>;

/** "day:slot" → recipe id the family swapped in. */
export type RamadanSwaps = Record<string, string>;

/** Small, fast, seeded random numbers: the same family gets the same plan. */
function seeded(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

function shuffled<T>(items: T[], rand: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

const typeOf = (r: RecipeRow) => (r.meal_type?.name ?? '').toLowerCase();
const SOUP = /\b(soup|soupe|shorba|chorba|shorbat|harira|soto|broth|bissara|velout[eé])\b/i;
const isSoup = (r: RecipeRow) => SOUP.test(r.name) && !['dessert', 'drink'].includes(typeOf(r));
const num = (v: number | string | null | undefined) => (v === null || v === undefined || v === '' ? null : Number(v));

/** Nutrition limits for the family's health needs; a recipe without the number is kept. */
function fitsHealth(r: RecipeRow, slot: RamadanSlot, health: string[]): boolean {
  const sugar = num(r.sugar);
  const sodium = num(r.sodium);
  if (health.includes('diabetes') && sugar !== null) {
    const max = slot === 'dessert' ? 15 : slot === 'drink' ? 10 : slot === 'suhoor' ? 10 : 15;
    if (sugar > max) return false;
  }
  if (health.includes('blood-pressure') && sodium !== null && sodium > 700) return false;
  return true;
}

/** Protein and slow energy for a long day: enough protein, not sweet. */
export function isBalancedSuhoor(r: RecipeRow): boolean {
  const protein = num(r.protein);
  const sugar = num(r.sugar);
  return protein !== null && protein >= 12 && (sugar === null || sugar <= 15);
}

/** The recipes that can go in a slot, best first: the family's cuisines, then any cuisine. */
export function ramadanPool(slot: RamadanSlot, recipes: RecipeRow[], flags: RamadanFlags, family: RamadanFamily): RecipeRow[] {
  const hard = family.diets.filter((d) => !SOFT_DIETS.includes(d));
  const dislikes = (family.dislikes ?? []).map((d) => d.toLowerCase());
  const health = family.health ?? [];
  const safe = recipes.filter(
    (r) =>
      recipeSuits(r, family.allergies, hard) &&
      fitsHealth(r, slot, health) &&
      !dislikes.some((d) => r.recipe_ingredients.some((ri) => (ri.ingredient?.name ?? '').toLowerCase().includes(d)))
  );
  let pool: RecipeRow[];
  if (slot === 'suhoor') {
    // Cooked in the night: quick, or made the evening before.
    const base = (max: number) => safe.filter((r) => flags.suhoor.has(r.id) && typeOf(r) !== 'drink' && (minutesOf(r) <= max || flags.makeAhead.has(r.id)));
    pool = base(30);
    if (pool.length < 10) pool = base(45);
    if (family.balancedSuhoor !== false) {
      const balanced = pool.filter(isBalancedSuhoor);
      // Enough for a varied month: keep to them; otherwise the balanced ones first.
      pool = balanced.length >= 15 ? balanced : [...balanced, ...pool.filter((r) => !balanced.includes(r))];
    }
  } else if (slot === 'drink') {
    pool = safe.filter((r) => typeOf(r) === 'drink' && !/\b(coffee|espresso|latte|energy)\b/i.test(r.name) && minutesOf(r) <= 30);
  } else if (slot === 'soup') {
    pool = safe.filter((r) => isSoup(r) && minutesOf(r) <= 75);
  } else if (slot === 'starter') {
    pool = safe.filter(
      (r) => !isSoup(r) && (['starter', 'salad'].includes(typeOf(r)) || (typeOf(r) === 'snack' && flags.iftar.has(r.id))) && minutesOf(r) <= 60
    );
  } else if (slot === 'main') {
    pool = safe.filter((r) => flags.iftar.has(r.id) && ['lunch', 'dinner'].includes(typeOf(r)) && !isSoup(r) && minutesOf(r) <= 75);
  } else {
    pool = safe.filter((r) => typeOf(r) === 'dessert');
    // Lightest first for a family with diabetes.
    if (health.includes('diabetes')) pool = [...pool].sort((a, b) => (num(a.sugar) ?? 99) - (num(b.sugar) ?? 99));
  }
  const mine = new Set(family.cuisines);
  const inMine = pool.filter((r) => r.cuisine && mine.has(r.cuisine.name));
  // Enough in the family's cuisines for a varied month: keep to them.
  const enough = slot === 'main' || slot === 'suhoor' ? 10 : 6;
  return mine.size && inMine.length >= enough ? inMine : [...inMine, ...pool.filter((r) => !inMine.includes(r))];
}

/** The month's plan, one entry per date. Courses not chosen stay empty. */
export function buildRamadanPlan(
  recipes: RecipeRow[],
  flags: RamadanFlags,
  family: RamadanFamily,
  dates: string[],
  seed: string,
  swaps: RamadanSwaps = {},
  courses: IftarCourse[] = IFTAR_COURSES
): RamadanDay[] {
  const byId = new Map(recipes.map((r) => [r.id, r]));
  const slots: RamadanSlot[] = ['suhoor', ...courses];
  const picks = {} as Record<RamadanSlot, RecipeRow[]>;
  for (const { key } of RAMADAN_SLOTS) picks[key] = [];
  for (const key of slots) {
    const rand = seeded(`${seed}:${key}`);
    const pool = ramadanPool(key, recipes, flags, family);
    const order = shuffled(pool, rand);
    const out: RecipeRow[] = [];
    let i = 0;
    for (let d = 0; d < dates.length && order.length; d++) {
      // Not the same cuisine two days running when another one is there.
      let k = i % order.length;
      const prev = out[d - 1]?.cuisine?.name;
      for (let tries = 0; tries < order.length && prev && order[k]!.cuisine?.name === prev; tries++) k = (k + 1) % order.length;
      out.push(order[k]!);
      if (k !== i % order.length) [order[i % order.length], order[k]] = [order[k]!, order[i % order.length]!];
      i++;
    }
    picks[key] = out;
  }
  return dates.map((date, d) => {
    const pick = (slot: RamadanSlot) => (slots.includes(slot) ? byId.get(swaps[`${d + 1}:${slot}`] ?? '') ?? picks[slot][d] ?? null : null);
    return { day: d + 1, date, suhoor: pick('suhoor'), drink: pick('drink'), soup: pick('soup'), starter: pick('starter'), main: pick('main'), dessert: pick('dessert') };
  });
}

/** Another recipe for one slot of one day, not already in the month. */
export function ramadanSwap(days: RamadanDay[], day: number, slot: RamadanSlot, pool: RecipeRow[]): RecipeRow | null {
  const used = new Set(days.map((d) => d[slot]?.id));
  const current = days[day - 1]?.[slot]?.id;
  const start = Math.max(0, pool.findIndex((r) => r.id === current));
  for (let n = 1; n <= pool.length; n++) {
    const r = pool[(start + n) % pool.length]!;
    if (!used.has(r.id)) return r;
  }
  return pool.find((r) => r.id !== current) ?? null;
}

/** Days in weeks of 7 (the last one shorter): Week 1 = days 1–7. */
export function ramadanWeeks(days: RamadanDay[]): RamadanDay[][] {
  const weeks: RamadanDay[][] = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));
  return weeks;
}

/** Some days as a meal plan, so the usual "what's missing" and shopping code can use them. */
export function ramadanDaysAsPlan(days: RamadanDay[], householdSize: number): GeneratedMealPlan {
  return {
    id: `ramadan-${days[0]?.date ?? ''}`,
    duration: days.length,
    weekStartDate: days[0]?.date ?? '',
    days: days.map((d, i) => ({
      dayIndex: i,
      dayName: '',
      date: d.date,
      meals: [
        d.suhoor && toMockMeal(d.suhoor, 'Suhoor', householdSize),
        ...IFTAR_COURSES.map((c) => d[c] && toMockMeal(d[c]!, 'Iftar', householdSize)),
      ].filter((m): m is NonNullable<typeof m> => !!m),
    })),
  };
}

/** Reads recipe_enrichment rows into flags. */
export function ramadanFlags(rows: { recipe_id: string; suhoor: boolean | null; iftar: boolean | null; make_ahead: boolean | null }[]): RamadanFlags {
  const f: RamadanFlags = { suhoor: new Set(), iftar: new Set(), makeAhead: new Set() };
  for (const r of rows) {
    if (r.suhoor) f.suhoor.add(r.recipe_id);
    if (r.iftar) f.iftar.add(r.recipe_id);
    if (r.make_ahead) f.makeAhead.add(r.recipe_id);
  }
  return f;
}

/** The 30 dates from the first day of Ramadan (local dates, YYYY-MM-DD). */
export function ramadanDates(start: string, count = 30): string[] {
  const [y, m, d] = start.split('-').map(Number);
  return Array.from({ length: count }, (_, i) => {
    const t = new Date(y!, m! - 1, d! + i, 12);
    return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
  });
}

/** This Ramadan if it has started (and not ended), otherwise the next one. */
export function ramadanStartFor(today = new Date()): { year: number; start: string } | null {
  const t = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const years = Object.keys(RAMADAN_STARTS).map(Number).sort((a, b) => a - b);
  for (const y of years) {
    const start = RAMADAN_STARTS[y]!;
    const end = ramadanDates(start, 30)[29]!;
    if (t <= end) return { year: y, start };
  }
  return null;
}
