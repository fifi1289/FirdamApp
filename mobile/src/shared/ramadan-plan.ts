// GENERATED from features/ramadan/ramadan-plan.ts by mobile/scripts/sync-shared.mjs — do not edit here.
import { SOFT_DIETS, cuisineNames, minutesOf, recipeSuits, toMockMeal, type GeneratedMealPlan, type RecipeRow } from './plan-core';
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
  /** Checked as freezing well (unknown counts as no). */
  freezer: Set<string>;
  /** Share (0–1) of a dish's work that can be done the evening before (chopping, soaking, marinating, a sauce). */
  ahead: Map<string, number>;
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
  /** Minutes of hands-on cooking the family has before iftar. */
  budget?: number;
  /** Portions cooked (adults + children × ¾), for realistic hands-on times. */
  portions?: number;
  /** Suhoor is cooked fresh before fajr (otherwise make-ahead dishes come first). */
  freshSuhoor?: boolean;
  /** Minutes the family really has on a given date (home late, lighter last nights); overrides budget. */
  dayBudget?: Record<string, number>;
  /** Dates whose main should come from the freezer (cooked and frozen on an earlier weekend). */
  freezerDays?: Set<string>;
  /** How many different mains fit in the freezer for those days (each made in a big batch). */
  freezerMains?: number;
  /** Evenings are free for a little prep: a dish counts only what is left to do on the day. */
  eveningPrep?: boolean;
  /** Someone is home by mid-afternoon, so a pot can simmer for hours (machboos, harees). */
  longSimmer?: boolean;
}

/** A slow classic: little to do by hand, long on the stove. */
const SLOW_HANDS_ON = 35;
const SLOW_TOTAL = 180;
const isSlowClassic = (r: RecipeRow) => (r.prep_time_minutes ?? 0) > 0 && r.prep_time_minutes! <= SLOW_HANDS_ON && minutesOf(r) <= SLOW_TOTAL;

/** Most of the evening before that goes on getting tomorrow's iftar ready. */
export const EVENING_PREP_MAX = 45;

/**
 * Minutes left to cook on the day once the steps that keep overnight are done the
 * evening before: a tajine too long for one hour still fits when its marinade and
 * chopping are done last night.
 */
export function dayOfMinutes(slot: RamadanSlot, r: RecipeRow, flags: RamadanFlags, family: RamadanFamily, batches = 1): number {
  const full = courseMinutes(slot, r, family.portions ?? 4, batches);
  if (!family.eveningPrep || slot === 'suhoor') return full;
  const ahead = Math.min(Math.round(full * (flags.ahead.get(r.id) ?? 0)), EVENING_PREP_MAX);
  return Math.max(5, full - ahead);
}

/** `again`: the slot is the second day of a dish cooked for two days (soup, dessert). */
export type RamadanDay = {
  day: number;
  date: string;
  again: Partial<Record<RamadanSlot, boolean>>;
  frozen?: boolean;
} & Record<RamadanSlot, RecipeRow | null>;

/** Soup and dessert are made for two days at a time, as families do. */
export const TWO_DAY_SLOTS: RamadanSlot[] = ['soup', 'dessert'];

/**
 * Hands-on minutes for a dish, for the family's portions: the recipe's prep time
 * (or a third of its total), a little longer for a bigger batch.
 */
export function activeMinutes(r: RecipeRow, portions = 4, batches = 1): number {
  const total = minutesOf(r);
  const base = r.prep_time_minutes && r.prep_time_minutes > 0 ? r.prep_time_minutes : Math.round(total / 3);
  const ratio = (portions * batches) / Math.max(1, r.servings ?? 4);
  const scale = ratio > 1 ? Math.min(1.8, 1 + 0.3 * Math.log2(ratio)) : 1;
  return Math.max(5, Math.round((base * scale) / 5) * 5);
}

/** Hands-on minutes that are never less than a real kitchen needs for the course. */
const FLOOR: Record<RamadanSlot, number> = {
  suhoor: 10,
  drink: 5,
  soup: 15,
  starter: 15,
  main: 20,
  dessert: 15,
};
export function courseMinutes(slot: RamadanSlot, r: RecipeRow, portions = 4, batches = 1): number {
  return Math.max(FLOOR[slot], activeMinutes(r, portions, batches));
}

/** Total minutes until a dish is ready (hands-on, then simmering or baking), for the batch. */
export function readyMinutes(r: RecipeRow, portions = 4, batches = 1): number {
  const total = minutesOf(r) || 30;
  return Math.max(total, activeMinutes(r, portions, batches) + (r.cook_time_minutes ?? 0));
}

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

/** The kinds of dish in the Ramadan Recipes tab. */
export type RamadanCategory = 'soups' | 'breads' | 'salads' | 'mains' | 'sweets' | 'drinks' | 'suhoor';

const SOUP_NAME = /\b(soup|soupe|shorba|chorba|shorbat|harira|soto|broth|bissara|besara|velout[eé]|lablabi|sharba|dchicha|hssoua)\b/i;
/** Breads, flatbreads and savoury pastries, stuffed or plain: every country has its own. */
const BREAD =
  /\b(msem+en|baghrir|beghrir|harcha|batbout|meloui|mlawi|rghaif|rghayef|khobz|khubz|khub[zs]|bread|flatbread|pita|manakish|manaeesh|man[ao]ugh?eesh|mankousheh|fatayer|sfiha|sfeeha|sambous[ae]ks?|samboo?sas?|sambusas?|samosas?|boureks?|b[uo]reks?|briks?|briouats?|briouates?|briwats?|pastilla|bastilla|pizza|quiche|chausson|nems|spring rolls?|cigars?|matlou|kesra|mtabga|khameer|ka'?ak|paratha|naan|roti|gozleme|pide|lahmacun|hawawshi|fricass[eé]e|malsouka|mhajeb|m'hedjeb|rakakat|regag|lahoh|lahooh|mutabbaq|martabak|kisra)\b/i;
const SALAD = /\b(salad|salade|slata|salatet|salata|tabbouleh|fattoush|zaalouk|taktouka|felfla|mtabbal|moutabal|mutabbal|baba gh?anoush|hummus|muhammara|dip|daqa|dakka|jajeek|labneh|mezze)\b/i;

/** The one kind of dish a recipe is, for the tiles (suhoor dishes also show under Suhoor). */
export function ramadanCategory(r: RecipeRow, flags: RamadanFlags): RamadanCategory | null {
  const t = typeOf(r);
  // What comes after "with" is a side or a topping, not what the dish is.
  const name = r.name.split(/\s+with\s+/i)[0]!;
  if (t === 'drink') return 'drinks';
  if (t === 'dessert') return 'sweets';
  if (SOUP_NAME.test(name)) return 'soups';
  if (SALAD.test(name)) return 'salads';
  if (BREAD.test(name)) return 'breads';
  if (t === 'starter' || t === 'salad') return 'salads';
  if (flags.iftar.has(r.id) && ['lunch', 'dinner'].includes(t)) return 'mains';
  if (flags.suhoor.has(r.id)) return 'suhoor';
  if (flags.iftar.has(r.id) && t === 'snack') return 'salads';
  return null;
}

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
// Sorting the whole library takes a moment on a phone, so each list is worked out once for a
// family's answers. Keyed on the family object: keep it the same while only dishes change.
const poolCache = new WeakMap<RamadanFamily, Map<RamadanSlot, { recipes: RecipeRow[]; flags: RamadanFlags; pool: RecipeRow[] }>>();

export function ramadanPool(slot: RamadanSlot, recipes: RecipeRow[], flags: RamadanFlags, family: RamadanFamily): RecipeRow[] {
  let mine = poolCache.get(family);
  if (!mine) poolCache.set(family, (mine = new Map()));
  const kept = mine.get(slot);
  if (kept && kept.recipes === recipes && kept.flags === flags) return kept.pool;
  const pool = buildPool(slot, recipes, flags, family);
  mine.set(slot, { recipes, flags, pool });
  return pool;
}

function buildPool(slot: RamadanSlot, recipes: RecipeRow[], flags: RamadanFlags, family: RamadanFamily): RecipeRow[] {
  const hard = family.diets.filter((d) => !SOFT_DIETS.includes(d.toLowerCase()));
  const dislikes = (family.dislikes ?? []).map((d) => d.toLowerCase());
  const health = family.health ?? [];
  const safe = recipes.filter(
    (r) => recipeSuits(r, family.allergies, hard) && fitsHealth(r, slot, health) && !dislikes.some((d) => r.recipe_ingredients.some((ri) => (ri.ingredient?.name ?? '').toLowerCase().includes(d)))
  );
  let pool: RecipeRow[];
  if (slot === 'suhoor') {
    // Cooked in the night: quick, or made the evening before.
    const base = (max: number) => safe.filter((r) => flags.suhoor.has(r.id) && typeOf(r) !== 'drink' && (minutesOf(r) <= max || flags.makeAhead.has(r.id)));
    pool = base(30);
    if (pool.length < 10) pool = base(45);
  } else if (slot === 'drink') {
    pool = safe.filter((r) => typeOf(r) === 'drink' && !/\b(coffee|espresso|latte|energy)\b/i.test(r.name) && minutesOf(r) <= 30);
  } else if (slot === 'soup') {
    pool = safe.filter((r) => isSoup(r) && minutesOf(r) <= 75);
  } else if (slot === 'starter') {
    pool = safe.filter((r) => !isSoup(r) && (['starter', 'salad'].includes(typeOf(r)) || ramadanCategory(r, flags) === 'salads' || (typeOf(r) === 'snack' && flags.iftar.has(r.id))) && minutesOf(r) <= 60);
  } else if (slot === 'main') {
    // Not salads and dips (zaalouk, tabbouleh): they belong with the starters.
    pool = safe.filter((r) => flags.iftar.has(r.id) && ['lunch', 'dinner'].includes(typeOf(r)) && !isSoup(r) && ramadanCategory(r, flags) !== 'salads' && (minutesOf(r) <= 75 || (!!family.longSimmer && isSlowClassic(r))));
  } else {
    pool = safe.filter((r) => typeOf(r) === 'dessert');
    // Lightest first for a family with diabetes.
    if (health.includes('diabetes')) pool = [...pool].sort((a, b) => (num(a.sugar) ?? 99) - (num(b.sugar) ?? 99));
  }
  // The family's cuisines first, even if a dish comes back a few times in the month. Too few:
  // the nearest cuisines (Moroccan → Algerian, Tunisian…), never a random mix.
  let group = byCuisine(pool, family.cuisines);
  if (slot === 'suhoor') {
    // Within those cuisines: balanced (protein and slow energy), and made the evening before
    // unless suhoor is cooked fresh, whenever there are enough for a varied month.
    const keep = (test: (r: RecipeRow) => boolean) => {
      const yes = group.filter(test);
      if (yes.length >= 5) group = yes;
    };
    if (family.balancedSuhoor !== false) keep(isBalancedSuhoor);
    if (!family.freshSuhoor) keep((r) => flags.makeAhead.has(r.id));
  }
  // Within the family's time before iftar: each course's hands-on time fits its share.
  if (family.budget && slot !== 'suhoor') {
    const share: Record<IftarCourse, number> = {
      drink: 10,
      soup: family.budget * 0.4,
      starter: family.budget * 0.35,
      main: family.budget * 0.6,
      dessert: family.budget * 0.5,
    };
    const fits = group.filter((r) => dayOfMinutes(slot, r, flags, family) <= Math.max(10, share[slot as IftarCourse]));
    group = fits.length >= 3 ? fits : [...group].sort((a, b) => dayOfMinutes(slot, a, flags, family) - dayOfMinutes(slot, b, flags, family)).slice(0, Math.max(3, fits.length));
  }
  return group;
}

/** Cuisines that cook alike, for when a family's own cuisine has too few dishes for a course. */
const NEAR: string[][] = [
  ['Moroccan', 'Algerian', 'Tunisian', 'Libyan', 'Mauritanian', 'Maghrebi', 'North African'],
  ['Lebanese', 'Syrian', 'Palestinian', 'Jordanian', 'Levantine', 'Iraqi', 'Middle Eastern'],
  ['Egyptian', 'Sudanese'],
  ['Saudi', 'Emirati', 'Kuwaiti', 'Qatari', 'Bahraini', 'Omani', 'Yemeni', 'Gulf', 'Arabian'],
  ['Turkish', 'Bosnian', 'Albanian', 'Balkan', 'Kosovar', 'Tatar', 'Azerbaijani'],
  ['Persian', 'Iranian', 'Afghan', 'Uzbek', 'Tajik', 'Central Asian'],
  ['Pakistani', 'Indian', 'Bangladeshi', 'Sri Lankan', 'Hyderabadi', 'South Asian'],
  ['Malaysian', 'Indonesian', 'Bruneian', 'Singaporean', 'Thai', 'Southeast Asian'],
  ['Nigerian', 'Senegalese', 'Ghanaian', 'Malian', 'Gambian', 'West African'],
  ['Somali', 'Ethiopian', 'Eritrean', 'Djiboutian', 'Kenyan', 'Swahili', 'East African'],
  ['Chinese', 'Hui', 'Uyghur'],
];

function byCuisine(pool: RecipeRow[], cuisines: string[]): RecipeRow[] {
  if (!cuisines.length) return pool;
  const mine = new Set(cuisines);
  const inMine = pool.filter((r) => cuisineNames(r).some((c) => mine.has(c)));
  if (inMine.length >= 3) return inMine;
  const near = new Set(NEAR.filter((g) => g.some((c) => mine.has(c))).flat());
  const inNear = pool.filter((r) => !inMine.includes(r) && cuisineNames(r).some((c) => near.has(c)));
  if (inMine.length + inNear.length >= 3) return [...inMine, ...inNear];
  // Nothing close enough: theirs and the nearest first, then the rest.
  return [...inMine, ...inNear, ...pool.filter((r) => !inMine.includes(r) && !inNear.includes(r))];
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
  const pools = {} as Record<RamadanSlot, RecipeRow[]>;
  for (const key of slots) {
    const rand = seeded(`${seed}:${key}`);
    const pool = ramadanPool(key, recipes, flags, family);
    pools[key] = pool;
    const order = shuffled(pool, rand);
    const out: RecipeRow[] = [];
    let i = 0;
    // Two-day dishes: one pick for each pair of days.
    const count = TWO_DAY_SLOTS.includes(key) ? Math.ceil(dates.length / 2) : dates.length;
    for (let d = 0; d < count && order.length; d++) {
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
  const portions = family.portions ?? 4;
  // A two-day dish changed on its first day (to fit the time): the second day follows it.
  const pairOverride = new Map<string, RecipeRow>();
  let last: RamadanDay | null = null;
  return dates.map((date, d) => {
    const again: Partial<Record<RamadanSlot, boolean>> = {};
    const pick = (slot: RamadanSlot): RecipeRow | null => {
      if (!slots.includes(slot)) return null;
      const swapped = byId.get(swaps[`${d + 1}:${slot}`] ?? '');
      if (swapped) return swapped;
      if (!TWO_DAY_SLOTS.includes(slot)) return picks[slot][d] ?? null;
      const second = d % 2 === 1;
      const prevSwap = second ? byId.get(swaps[`${d}:${slot}`] ?? '') : undefined;
      if (prevSwap) {
        again[slot] = true;
        return prevSwap;
      }
      const base = pairOverride.get(`${Math.floor(d / 2)}:${slot}`) ?? picks[slot][Math.floor(d / 2)] ?? null;
      if (second && base) again[slot] = true;
      return base;
    };
    const day: RamadanDay = {
      day: d + 1,
      date,
      again,
      suhoor: pick('suhoor'),
      drink: pick('drink'),
      soup: pick('soup'),
      starter: pick('starter'),
      main: pick('main'),
      dessert: pick('dessert'),
    };
    // Last nights with freezer meals: a main that freezes well, cooked on an earlier weekend.
    if (family.freezerDays?.has(date) && day.main && !swaps[`${d + 1}:main`]) {
      // A few mains, each cooked in a big batch and frozen in portions, taking turns.
      const frozen = shuffled(
        pools.main.filter((r) => flags.freezer.has(r.id)),
        seeded(`${seed}:freezer`)
      ).slice(0, Math.max(1, family.freezerMains ?? 2));
      const turn = frozen[d % frozen.length];
      if (turn) day.main = turn.id === last?.main?.id && frozen.length > 1 ? frozen[(d + 1) % frozen.length]! : turn;
    }
    if (family.freezerDays?.has(date) && day.main && flags.freezer.has(day.main.id) && !swaps[`${d + 1}:main`]) day.frozen = true;
    // Over the family's time before iftar: quicker dishes (starter, dessert, main, soup), then
    // no starter that day (the soup and the main are enough). Swapped dishes are kept.
    const budget = family.dayBudget?.[date] ?? family.budget;
    if (budget) {
      // What is left on the day: the dishes' hands-on time, less what the evening before can
      // take (at most EVENING_PREP_MAX minutes for the whole iftar; day 1 has no evening before).
      const cooked = () => {
        let full = 0;
        let ahead = 0;
        for (const c of IFTAR_COURSES) {
          if (!day[c] || day.again[c] || (c === 'main' && day.frozen)) continue;
          const m = courseMinutes(c, day[c]!, portions, TWO_DAY_SLOTS.includes(c) ? 2 : 1);
          full += m;
          ahead += Math.min(Math.round(m * (flags.ahead.get(day[c]!.id) ?? 0)), Math.max(0, m - 5));
        }
        return full - (family.eveningPrep && d > 0 ? Math.min(EVENING_PREP_MAX, ahead) : 0);
      };
      // Not a dish already on the table today or yesterday.
      const used = new Set([
        ...IFTAR_COURSES.map((c) => day[c]?.id),
        ...IFTAR_COURSES.map((c) => last?.[c]?.id),
        // …nor the next pair's soup or dessert.
        ...TWO_DAY_SLOTS.map((c) => picks[c][Math.floor(d / 2) + 1]?.id),
      ]);
      for (const c of ['starter', 'dessert', 'main', 'soup'] as const) {
        if (cooked() <= budget) break;
        if (!day[c] || day.again[c] || swaps[`${d + 1}:${c}`] || (c === 'main' && day.frozen)) continue;
        const batches = TWO_DAY_SLOTS.includes(c) ? 2 : 1;
        // Day 1 has no evening before it to prepare in.
        const fam = { ...family, portions, eveningPrep: family.eveningPrep && d > 0 };
        const quickest = [...pools[c]].filter((r) => !used.has(r.id)).sort((a, b) => dayOfMinutes(c, a, flags, fam, batches) - dayOfMinutes(c, b, flags, fam, batches));
        const quicker = quickest.slice(0, 8)[d % Math.min(8, quickest.length)];
        if (quicker && dayOfMinutes(c, quicker, flags, fam, batches) < dayOfMinutes(c, day[c]!, flags, fam, batches)) {
          day[c] = quicker;
          if (batches === 2) pairOverride.set(`${Math.floor(d / 2)}:${c}`, quicker);
        }
      }
      if (cooked() > budget && day.starter && !swaps[`${d + 1}:starter`] && (day.soup || day.main)) day.starter = null;
    }
    last = day;
    return day;
  });
}

/** Another recipe for one slot of one day, not already in the month. */
export function ramadanSwap(days: RamadanDay[], day: number, slot: RamadanSlot, pool: RecipeRow[]): RecipeRow | null {
  const used = new Set(days.map((d) => d[slot]?.id));
  const current = days[day - 1]?.[slot]?.id;
  const start = Math.max(
    0,
    pool.findIndex((r) => r.id === current)
  );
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

/** Breakfast and lunch for those eating during the day. */
export type DaytimeSlot = 'breakfast' | 'lunch';
export type DaytimeDay = Record<DaytimeSlot, RecipeRow | null>;

/** Simple dishes safe for the family (allergies, diets, health), their cuisines first. */
export function daytimePool(slot: DaytimeSlot, recipes: RecipeRow[], family: RamadanFamily): RecipeRow[] {
  const hard = family.diets.filter((d) => !SOFT_DIETS.includes(d.toLowerCase()));
  const dislikes = (family.dislikes ?? []).map((d) => d.toLowerCase());
  const safe = recipes.filter(
    (r) =>
      typeOf(r) === slot &&
      minutesOf(r) <= (slot === 'breakfast' ? 20 : 45) &&
      recipeSuits(r, family.allergies, hard) &&
      fitsHealth(r, 'main', family.health ?? []) &&
      !dislikes.some((d) => r.recipe_ingredients.some((ri) => (ri.ingredient?.name ?? '').toLowerCase().includes(d)))
  );
  return byCuisine(safe, family.cuisines);
}

/** Breakfast and lunch for each date; the same family gets the same ones, swaps kept ("day:lunch"). */
export function buildDaytimePlan(recipes: RecipeRow[], family: RamadanFamily, dates: string[], seed: string, swaps: RamadanSwaps = {}): DaytimeDay[] {
  const byId = new Map(recipes.map((r) => [r.id, r]));
  const order = (slot: DaytimeSlot) => shuffled(daytimePool(slot, recipes, family), seeded(`${seed}:${slot}`));
  const b = order('breakfast');
  const l = order('lunch');
  const pick = (list: RecipeRow[], slot: DaytimeSlot, d: number) => byId.get(swaps[`${d + 1}:${slot}`] ?? '') ?? (list.length ? list[d % list.length]! : null);
  return dates.map((_, d) => ({ breakfast: pick(b, 'breakfast', d), lunch: pick(l, 'lunch', d) }));
}

/** Some days as a meal plan, so the usual "what's missing" and shopping code can use them. */
export function ramadanDaysAsPlan(
  days: RamadanDay[],
  householdSize: number,
  suhoorSize = householdSize,
  /** Breakfast and lunch for those eating during the day all Ramadan. */
  daytime?: { days: DaytimeDay[]; portions: number }
): GeneratedMealPlan {
  return {
    id: `ramadan-${days[0]?.date ?? ''}`,
    duration: days.length,
    weekStartDate: days[0]?.date ?? '',
    days: days.map((d, i) => ({
      dayIndex: i,
      dayName: '',
      date: d.date,
      meals: [
        daytime?.portions && daytime.days[d.day - 1]?.breakfast && toMockMeal(daytime.days[d.day - 1]!.breakfast!, 'Breakfast', daytime.portions),
        daytime?.portions && daytime.days[d.day - 1]?.lunch && toMockMeal(daytime.days[d.day - 1]!.lunch!, 'Lunch', daytime.portions),
        d.suhoor && toMockMeal(d.suhoor, 'Suhoor', suhoorSize),
        // Two-day dishes: bought for twice the portions on their first day, nothing on the second.
        ...IFTAR_COURSES.map((c) => d[c] && !d.again[c] && toMockMeal(d[c]!, 'Iftar', householdSize * (days[i + 1]?.again[c] ? 2 : 1))),
      ].filter((m): m is ReturnType<typeof toMockMeal> => !!m),
    })),
  };
}

type FlagRow = { recipe_id: string; suhoor: boolean | null; iftar: boolean | null; make_ahead: boolean | null; freezer?: boolean | null; ahead_share?: number | string | null };
type RpcClient = { rpc: (fn: string) => { range: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }> } };

/**
 * Every Ramadan flag row. The database sends at most 1,000 rows per request,
 * and there are more Ramadan dishes than that, so it reads page by page.
 */
export async function loadRamadanFlags(supabase: unknown): Promise<RamadanFlags> {
  const client = supabase as RpcClient;
  const rows: FlagRow[] = [];
  for (let from = 0; from < 50_000; from += 1000) {
    const { data, error } = await client.rpc('ramadan_recipe_flags').range(from, from + 999);
    if (error) throw new Error(error.message);
    const page = (data ?? []) as FlagRow[];
    rows.push(...page);
    if (page.length < 1000) break;
  }
  return ramadanFlags(rows);
}

/** Reads recipe_enrichment rows into flags. */
export function ramadanFlags(
  rows: {
    recipe_id: string;
    suhoor: boolean | null;
    iftar: boolean | null;
    make_ahead: boolean | null;
    freezer?: boolean | null;
    ahead_share?: number | string | null;
  }[]
): RamadanFlags {
  const f: RamadanFlags = {
    suhoor: new Set(),
    iftar: new Set(),
    makeAhead: new Set(),
    freezer: new Set(),
    ahead: new Map(),
  };
  for (const r of rows) {
    if (r.suhoor) f.suhoor.add(r.recipe_id);
    if (r.iftar) f.iftar.add(r.recipe_id);
    if (r.make_ahead) f.makeAhead.add(r.recipe_id);
    if (r.freezer) f.freezer.add(r.recipe_id);
    const share = Number(r.ahead_share ?? 0);
    if (share > 0) f.ahead.set(r.recipe_id, Math.min(1, share));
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
  const years = Object.keys(RAMADAN_STARTS)
    .map(Number)
    .sort((a, b) => a - b);
  for (const y of years) {
    const start = RAMADAN_STARTS[y]!;
    const end = ramadanDates(start, 30)[29]!;
    if (t <= end) return { year: y, start };
  }
  return null;
}

/**
 * Nothing is planned until the family asks. A week they asked Firdam to make is kept
 * whole ("week:0": "auto" in the swaps); otherwise only the dishes they chose show.
 */
export const weekOf = (day: number) => Math.floor((day - 1) / 7);
export const autoWeekKey = (week: number) => `week:${week}`;

export function chosenPlan(plan: RamadanDay[], swaps: RamadanSwaps): RamadanDay[] {
  return plan.map((d) => {
    if (swaps[autoWeekKey(weekOf(d.day))]) return d;
    const out: RamadanDay = { ...d, again: { ...d.again }, frozen: false };
    for (const { key } of RAMADAN_SLOTS) {
      const own = !!swaps[`${d.day}:${key}`];
      const second = !!d.again[key] && !!swaps[`${d.day - 1}:${key}`];
      if (!own && !second) {
        out[key] = null;
        delete out.again[key];
      }
    }
    return out;
  });
}

export function chosenDaytime(days: DaytimeDay[], swaps: RamadanSwaps): DaytimeDay[] {
  return days.map((d, i) => (swaps[autoWeekKey(weekOf(i + 1))] ? d : { breakfast: swaps[`${i + 1}:breakfast`] ? d.breakfast : null, lunch: swaps[`${i + 1}:lunch`] ? d.lunch : null }));
}

/** The swaps without anything of one week: its own picks and the "made for me" mark. */
export function clearWeek(swaps: RamadanSwaps, week: number): RamadanSwaps {
  return Object.fromEntries(Object.entries(swaps).filter(([k]) => k !== autoWeekKey(week) && (k.startsWith('week:') || weekOf(Number(k.split(':')[0])) !== week)));
}

/** Where a recipe of this kind goes on the table. */
export const SLOT_FOR: Record<'soups' | 'breads' | 'salads' | 'mains' | 'sweets' | 'drinks' | 'suhoor', RamadanSlot> = {
  soups: 'soup',
  breads: 'starter',
  salads: 'starter',
  mains: 'main',
  sweets: 'dessert',
  drinks: 'drink',
  suhoor: 'suhoor',
};

const madeForMe = (swaps: RamadanSwaps) => Object.keys(swaps).some((k) => k.startsWith('week:'));

/**
 * What the family sees. The month is only worked out (heavy on a phone) when they asked
 * for a week; their own picks are simply looked up.
 */
export function familyPlan(
  recipes: RecipeRow[],
  flags: RamadanFlags,
  family: RamadanFamily,
  dates: string[],
  seed: string,
  swaps: RamadanSwaps,
  courses: IftarCourse[] = IFTAR_COURSES
): RamadanDay[] {
  if (madeForMe(swaps)) return chosenPlan(buildRamadanPlan(recipes, flags, family, dates, seed, swaps, courses), swaps);
  const byId = new Map(recipes.map((r) => [r.id, r]));
  return dates.map((date, i) => {
    const day: RamadanDay = { day: i + 1, date, again: {}, frozen: false, suhoor: null, drink: null, soup: null, starter: null, main: null, dessert: null };
    for (const { key } of RAMADAN_SLOTS) {
      if (key !== 'suhoor' && !courses.includes(key)) continue;
      let r = byId.get(swaps[`${i + 1}:${key}`] ?? '') ?? null;
      if (!r && TWO_DAY_SLOTS.includes(key) && i % 2 === 1) {
        r = byId.get(swaps[`${i}:${key}`] ?? '') ?? null;
        if (r) day.again[key] = true;
      }
      day[key] = r;
    }
    return day;
  });
}

/** Breakfast and lunch, worked out the same way. */
export function familyDaytime(recipes: RecipeRow[], family: RamadanFamily, dates: string[], seed: string, swaps: RamadanSwaps): DaytimeDay[] {
  if (madeForMe(swaps)) return chosenDaytime(buildDaytimePlan(recipes, family, dates, seed, swaps), swaps);
  const byId = new Map(recipes.map((r) => [r.id, r]));
  return dates.map((_, i) => ({ breakfast: byId.get(swaps[`${i + 1}:breakfast`] ?? '') ?? null, lunch: byId.get(swaps[`${i + 1}:lunch`] ?? '') ?? null }));
}
