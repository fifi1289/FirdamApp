// GENERATED from features/kitchen-setup/guests-core.ts by mobile/scripts/sync-shared.mjs — do not edit here.
/**
 * Guests: when they arrive, who is coming, which courses, then a menu and a plan
 * counted back from the arrival time. Shared by firdam.com and the app. Pure:
 * the screens give it recipes already safe for the family's and guests' allergies.
 */
import type { StoredStage } from './day-plan';
import { GUEST_MENUS, type GuestMenu } from './guest-menus';

export const OCCASIONS = [
  { key: 'lunch', label: 'Lunch' },
  { key: 'dinner', label: 'Dinner' },
  { key: 'iftar', label: 'Iftar' },
  { key: 'tea', label: 'Tea & sweets' },
] as const;
/** 'brunch' only in visits saved before brunch became a recipe category. */
export type Occasion = (typeof OCCASIONS)[number]['key'] | 'brunch';

export const COURSES = [
  { key: 'starter', label: 'Starter' },
  { key: 'main', label: 'Main dish' },
  { key: 'side', label: 'Salad or side' },
  { key: 'dessert', label: 'Dessert' },
  { key: 'drinks', label: 'Drinks' },
  { key: 'kids', label: 'Snacks for kids' },
] as const;
export type Course = (typeof COURSES)[number]['key'];
export const COURSE_LABEL: Record<Course, string> = Object.fromEntries(COURSES.map((c) => [c.key, c.label])) as Record<Course, string>;

/** Courses picked to start with, by occasion. */
export function defaultCourses(occasions: Occasion[]): Course[] {
  const set = new Set<Course>();
  for (const o of occasions) {
    if (o === 'dinner' || o === 'lunch') ['starter', 'main', 'side', 'dessert'].forEach((c) => set.add(c as Course));
    if (o === 'iftar') ['starter', 'main', 'side', 'dessert', 'drinks'].forEach((c) => set.add(c as Course));
    if (o === 'brunch') ['main', 'side', 'drinks'].forEach((c) => set.add(c as Course));
    if (o === 'tea') ['dessert', 'drinks'].forEach((c) => set.add(c as Course));
  }
  return COURSES.map((c) => c.key).filter((c) => set.has(c));
}

export const GUEST_NEEDS = [
  { key: 'vegetarian', label: 'Vegetarian guest' },
  { key: 'diabetic', label: 'Diabetic guest' },
  { key: 'mild', label: 'No spicy food' },
] as const;
export type GuestNeed = (typeof GUEST_NEEDS)[number]['key'];

export type GuestEvent = {
  date: string; // YYYY-MM-DD
  time: string; // HH:MM, 24 h
  occasions: Occasion[];
  adults: number;
  children: number;
  allergies: string[];
  needs: GuestNeed[];
  courses: Course[];
  /** Empty = surprise me (the family's usual cuisines first). */
  cuisines: string[];
  /** A cuisine for one course only ("an Italian salad"), over `cuisines`. */
  courseCuisines?: Partial<Record<Course, string>>;
};

export const EMPTY_GUESTS: GuestEvent = { date: '', time: '18:00', occasions: ['dinner'], adults: 6, children: 0, allergies: [], needs: [], courses: ['starter', 'main', 'side', 'dessert'], cuisines: [] };

/** Portions to cook: children 12 and under eat about ¾ of an adult portion. */
export const guestPortions = (e: Pick<GuestEvent, 'adults' | 'children'>) => e.adults + e.children * 0.75;

export interface MenuCandidate {
  key: string;
  name: string;
  mealType: string | null;
  cuisine: string | null;
  tags: string[];
  ingredients: string[];
  minutes: number;
  vegetarian: boolean;
  lowSugar: boolean;
}

const SOUP = /\b(soup|harira|chorba|shorba|lentil soup|bissara|veloute|chowder)\b/i;
const STARTER = /\b(bourek|briouats?|sambousek|samosas?|samsa|fatayer|pastilla|brik|bric|spring rolls?|kibbeh|falafel|ta'?ameya|pakoras?|mezze|vine leaves|grape leaves|dolma|warak|yalanji|croquettes?|fritters?|skewers)\b/i;
const SIDE = /\b(salad|salade|zaalouk|taktouka|hummus|houmous|mutabal|moutabal|mtabbal|baba ganoush|tabbouleh|fattoush|khobz|bread|flatbread|naan|batbout|bing|pilaf|rice|raita|pickles?|slaw|roasted vegetables|mixed vegetables|potatoes|fries)\b/i;
/** Words that make a dish a meal on its own, not a side. */
const MEAL_WORDS = /\b(menemen|shakshuka|chakchouka|omelet+e?|eggs|dinner|special|chicken|lamb|beef|veal|meat|duck|turkey|confit|kefta|stuffed|noodles?|mince|qeema|keema|kofta|kebabs?|fish|salmon|tuna|shrimps?|prawns?|tagine|tajine|curry|stew|bowl|biryani|khichuri|couscous|chowder|(?:cheese)?burger|wrap|sandwich|omelet+e?|pasta)\b/i;
const DRINK = /\b(almond milk|hot milk|warm milk|spiced milk|juice|tea|chai|coffee|kahwe?|qahwa|cocoa|hot chocolate|sahlab|salep|smoothie|milkshake|lemonade|latte|karak|ayran|lassi|sharbat|sherbet|qamar ?al ?din|jallab|tamarind drink|sobia|hibiscus|karkade)\b/i;
const BAKED = /\b(scones?|cakes?|biscuits?|cookies?|sandwich(es)?|buns?)\b/i;
const SWEET = /\b(banana|custard|red bean|sesame paste|sweet|honey|syrup|sugar|chocolate|caramel|cake|cookies?|halwa|halva|pudding|jam|candy|dates?)\b/i;
const SPICY = /\b(harissa|chil+i|chile|cayenne|jalape[nñ]o|spicy|hot sauce|sriracha|piri)\b/i;

/** Which course a recipe can be served as. */
export function courseOf(c: MenuCandidate): Course | null {
  const t = (c.mealType ?? '').toLowerCase();
  const name = c.name;
  if (t.includes('drink') || (DRINK.test(name) && !BAKED.test(name) && (t.includes('snack') || t.includes('breakfast')))) return 'drinks';
  if (t.includes('dessert') || (t.includes('snack') && SWEET.test(name))) return 'dessert';
  if (t.includes('homemade')) return null;
  // Written as a starter or a salad (the recipe sheet's Starters and Salads tabs).
  if (t.includes('starter') || c.tags.some((x) => /^starter$/i.test(x))) return 'starter';
  if (t.includes('salad') || c.tags.some((x) => /^salad$/i.test(x))) return 'side';
  if (SOUP.test(name) && SWEET.test(name)) return 'dessert';
  if (SOUP.test(name)) return /\b(with (pounded|fufu|rice|eba|ugali|semovita|garri|starch)|dinner|lunch|noodles?|meatballs?|fufu|bowl)\b/i.test(name) ? 'main' : 'starter';
  if (STARTER.test(name) && !/\b(plate|platter|dinner|lunch|wraps?|sandwich|bowl|burgers?)\b|\bwith (rice|mujadara|couscous|fries|bread|pita|hummus and)\b/i.test(name)) return 'starter';
  if (SIDE.test(name) && !MEAL_WORDS.test(name) && !t.includes('breakfast')) return 'side';
  if (t.includes('snack')) return c.tags.some((x) => /kid/i.test(x)) ? 'kids' : 'starter';
  if (t.includes('lunch') || t.includes('dinner') || t.includes('breakfast')) return 'main';
  return null;
}

/** Brunch and tea want breakfast dishes and sweets, not a dinner stew. */
function fitsOccasion(c: MenuCandidate, course: Course, occasions: Occasion[]): boolean {
  const t = (c.mealType ?? '').toLowerCase();
  if (course !== 'main') return true;
  if (occasions.length === 1 && occasions[0] === 'brunch') return t.includes('breakfast');
  if (occasions.every((o) => o === 'tea')) return false;
  return !t.includes('breakfast') || occasions.includes('brunch');
}

const base = (s: string) => s.toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z]/g, '');
function jitter(key: string, round: number): number {
  let h = 2166136261 ^ round;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return ((h >>> 0) % 1000) / 1000;
}

export type MenuDish = { course: Course; key: string; name: string; cuisine?: string | null; note?: string; /** On the first dish of a menu that goes together: its name, "{0} family dinner", and the cuisine for {0}. */ menuTitle?: string; menuCuisine?: string };

/**
 * One dish per course (a second, vegetarian main when a vegetarian guest is coming and the
 * main isn't). `rounds` changes one course's suggestion ("Another idea").
 */
/** The main protein of a dish, to keep a menu that goes together. */
export type Protein = 'fish' | 'chicken' | 'meat' | 'none';
const FISH = /\b(fish|salmon|tuna|sardines?|cod|hake|sea ?bass|bream|tilapia|mackerel|trout|anchov\w*|shrimps?|prawns?|gambas|calamari|squid|octopus|mussels?|clams?|seafood|crab|lobster|scallops?)\b/i;
const CHICKEN = /\b(chicken|poultry|turkey|duck|quail|poussin)\b/i;
const MEAT = /\b(beef|lamb|veal|mutton|goat|camel|mince|minced meat|kefta|kofta|kufta|meatballs?|liver|merguez|sujuk|steak|brisket)\b/i;
export function proteinOf(c: Pick<MenuCandidate, 'name' | 'ingredients'>): Protein {
  // Fish sauce or anchovy paste seasons a dish; it doesn't make it a fish dish.
  const text = [c.name, ...c.ingredients].join(' ').replace(/\b(fish sauce|anchovy paste|dried shrimp paste|shrimp paste)\b/gi, '');
  if (FISH.test(text)) return 'fish';
  if (MEAT.test(text)) return 'meat';
  if (CHICKEN.test(text)) return 'chicken';
  return 'none';
}
/** Fish and seafood never share a menu with meat or chicken. */
const clashes = (a: Protein, b: Protein) => (a === 'fish' && (b === 'meat' || b === 'chicken')) || (b === 'fish' && (a === 'meat' || a === 'chicken'));

/** Cuisines that sit well together on one table. */
const REGIONS: string[][] = [
  ['Moroccan', 'Algerian', 'Tunisian', 'Libyan', 'Mauritanian'],
  ['Lebanese', 'Syrian', 'Palestinian', 'Jordanian', 'Levantine', 'Egyptian', 'Iraqi'],
  ['Saudi', 'Emirati', 'Kuwaiti', 'Qatari', 'Bahraini', 'Omani', 'Yemeni', 'Iraqi'],
  ['Turkish', 'Iranian', 'Afghan', 'Uzbek', 'Bosnian', 'Albanian'],
  ['Indian', 'Pakistani', 'Bangladeshi', 'Afghan', 'Sri Lankan'],
  ['Indonesian', 'Malaysian', 'Bruneian', 'Singaporean', 'Thai'],
  ['Nigerian', 'Senegalese', 'Ghanaian', 'Somali', 'Sudanese', 'Ethiopian'],
  ['Italian', 'French', 'Spanish', 'Greek', 'International'],
];
const sameRegion = (a: string | null, b: string | null) => !!a && !!b && (a === b || REGIONS.some((r) => r.includes(a) && r.includes(b)));

function pickByRules(all: MenuCandidate[], e: GuestEvent, usualCuisines: string[], rounds: Partial<Record<Course, number>>, seed: (MenuDish & { protein: Protein })[] = [], skip: Course[] = []): MenuDish[] {
  const liked = e.cuisines.length ? e.cuisines : usualCuisines;
  const seen = new Set<string>(seed.map((d) => base(d.name)));
  const chosen: (MenuDish & { protein: Protein })[] = [...seed];
  // The cuisines a course may come from: its own pick, else the visit's, else any.
  const wanted = (course: Course): string[] => (e.courseCuisines?.[course] ? [e.courseCuisines[course]!] : e.cuisines);
  const fromWanted = (c: MenuCandidate, course: Course) => {
    const w = wanted(course);
    return !w.length || (c.cuisine != null && w.includes(c.cuisine));
  };
  // Everything goes with the main dish: chosen first, then the rest around it.
  const main = () => chosen.find((m) => m.course === 'main' && !m.note);
  const pick = (course: Course, filter: (c: MenuCandidate) => boolean, round: number) => {
    const m = main();
    const pool = all
      .filter((c) => courseOf(c) === course && filter(c) && fitsOccasion(c, course, e.occasions))
      .filter((c) => !e.needs.includes('mild') || !SPICY.test([c.name, ...c.ingredients].join(' ')))
      .filter((c) => fromWanted(c, course))
      .filter((c) => !seen.has(base(c.name)))
      .filter((c) => !chosen.some((x) => clashes(x.protein, proteinOf(c))));
    if (!pool.length) return null;
    const score = (c: MenuCandidate) =>
      (liked.length && c.cuisine && liked.includes(c.cuisine) ? -3 : 0) +
      // With no cuisine picked for it, a course follows the main dish's cuisine, or its region.
      (m && !wanted(course).length ? (c.cuisine === m.cuisine ? -5 : sameRegion(c.cuisine ?? null, m.cuisine ?? null) ? -3 : 0) : 0) +
      // A starter or side of another protein than the main: not chicken twice.
      (m && course !== 'main' && proteinOf(c) !== 'none' && proteinOf(c) === m.protein ? 6 : 0) +
      (e.needs.includes('diabetic') && course === 'dessert' && c.lowSugar ? -4 : 0) +
      (c.tags.some((t) => /iftar|ramadan/i.test(t)) && e.occasions.includes('iftar') ? -2 : 0) +
      (c.tags.some((t) => /eid|guests?/i.test(t)) ? -1 : 0) +
      jitter(c.key, round) * 3;
    const sorted = [...pool].sort((a, b) => score(a) - score(b));
    const c = sorted[round % sorted.length];
    seen.add(base(c.name));
    return c;
  };
  const order: Course[] = [...e.courses].sort((a, b) => (a === 'main' ? -1 : b === 'main' ? 1 : 0)).filter((c) => !seed.some((d) => d.course === c) && !skip.includes(c));
  for (const course of order) {
    const c = pick(course, () => true, rounds[course] ?? 0);
    if (!c) continue;
    const note =
      course === 'dessert' && e.needs.includes('diabetic') ? (c.lowSugar ? 'Lower in sugar' : 'Keep some fruit for the diabetic guest') : undefined;
    chosen.push({ course, key: c.key, name: c.name, cuisine: c.cuisine, note, protein: proteinOf(c) });
    if (course === 'main' && e.needs.includes('vegetarian') && !c.vegetarian && !chosen.some((d) => d.note === 'For the vegetarian guest')) {
      const v = pick('main', (x) => x.vegetarian, rounds.main ?? 0);
      if (v) chosen.push({ course, key: v.key, name: v.name, cuisine: v.cuisine, note: 'For the vegetarian guest', protein: 'none' });
    }
  }
  // A main chosen by a menu: still a vegetarian main beside it when a vegetarian guest comes.
  const seededMain = seed.find((d) => d.course === 'main');
  if (seededMain && e.needs.includes('vegetarian') && !all.find((c) => c.key === seededMain.key)?.vegetarian && !chosen.some((d) => d.note === 'For the vegetarian guest')) {
    const v = pick('main', (x) => x.vegetarian, rounds.main ?? 0);
    if (v) chosen.push({ course: 'main', key: v.key, name: v.name, cuisine: v.cuisine, note: 'For the vegetarian guest', protein: 'none' });
  }
  // Shown in the order of a meal.
  const at = (c: Course) => COURSES.findIndex((x) => x.key === c);
  return chosen.sort((a, b) => at(a.course) - at(b.course)).map(({ protein: _p, ...d }) => d);
}

/** A menu's word matches at the start of a word: "lassi" is not in "Classic". */
const matcher = (pattern: string) => new RegExp(pattern.startsWith('^') ? pattern : `(?<![a-zà-ÿğışçöü])${pattern}`, 'i');
const FULL_PLATE = /\b(qeema|keema|dinner|lunch|kebabs?|kebap|kabob|curry|stew|platter with|plate with|with (naan|rice|fries|pita and|mujadara))\b/i;

/** The dishes of a menu that this visit can have, course by course, in the menu's order. */
function resolveMenu(menu: GuestMenu, all: MenuCandidate[], e: GuestEvent): Partial<Record<Course, MenuCandidate[]>> {
  const out: Partial<Record<Course, MenuCandidate[]>> = {};
  for (const course of e.courses) {
    const patterns = menu.courses[course];
    if (!patterns) continue;
    const own = e.courseCuisines?.[course];
    const allowed = own ? [own] : e.cuisines.length ? e.cuisines.filter((c) => menu.cuisines.includes(c)) : menu.cuisines;
    const seen = new Set<string>();
    const list: MenuCandidate[] = [];
    for (const p of patterns) {
      const re = matcher(p);
      for (const c of all) {
        if (!re.test(c.name) || !c.cuisine || !allowed.includes(c.cuisine) || seen.has(base(c.name))) continue;
        // A starter, side or sweet is never a full plate (a "kebab platter with naan" is no side).
        if (course !== 'main' && FULL_PLATE.test(c.name)) continue;
        if (e.needs.includes('mild') && SPICY.test([c.name, ...c.ingredients].join(' '))) continue;
        seen.add(base(c.name));
        list.push(c);
      }
    }
    if (list.length) out[course] = list;
  }
  return out;
}

/**
 * The menu for a visit. First a menu that families of that cuisine really serve together
 * (guest-menus), its dishes picked course by course; "Another idea" on the main dish moves to
 * the next such menu, on another course to the next dish of the same menu. Courses that the
 * menu lacks, or a visit with no such menu, are filled by the rules (pickByRules).
 */
export function pickMenu(all: MenuCandidate[], e: GuestEvent, usualCuisines: string[] = [], rounds: Partial<Record<Course, number>> = {}): MenuDish[] {
  const liked = e.cuisines.length ? e.cuisines : usualCuisines;
  const fits = GUEST_MENUS.filter(
    (m) => m.occasions.some((o) => e.occasions.includes(o)) && (!e.cuisines.length || m.cuisines.some((c) => e.cuisines.includes(c)) || Object.keys(e.courseCuisines ?? {}).length > 0)
  )
    .map((m) => ({ m, dishes: resolveMenu(m, all, e) }))
    .filter(({ m, dishes }) => (e.courses.includes('main') && m.courses.main ? !!dishes.main : Object.keys(dishes).length >= Math.min(2, e.courses.length)))
    // The family's own cuisines first, then a steady shuffle.
    // A menu made for this occasion first (an iftar menu for an iftar), then the family's own cuisines.
    .sort(
      (a, b) =>
        Number(b.m.occasions.length === 1 && e.occasions.includes(b.m.occasions[0])) - Number(a.m.occasions.length === 1 && e.occasions.includes(a.m.occasions[0])) ||
        Number(b.m.cuisines.some((c) => liked.includes(c))) - Number(a.m.cuisines.some((c) => liked.includes(c)))
    );
  if (!fits.length) return pickByRules(all, e, usualCuisines, rounds);
  const { m, dishes } = fits[(rounds.main ?? 0) % fits.length];
  const seed: (MenuDish & { protein: Protein })[] = [];
  const order: Course[] = [...e.courses].sort((a, b) => (a === 'main' ? -1 : b === 'main' ? 1 : 0));
  for (const course of order) {
    const options = (dishes[course] ?? []).filter((c) => !seed.some((d) => clashes(d.protein, proteinOf(c)) || base(d.name) === base(c.name)));
    if (!options.length) continue;
    const c = options[(course === 'main' ? Math.floor((rounds.main ?? 0) / fits.length) : rounds[course] ?? 0) % options.length];
    const note = course === 'dessert' && e.needs.includes('diabetic') ? (c.lowSugar ? 'Lower in sugar' : 'Keep some fruit for the diabetic guest') : undefined;
    seed.push({ course, key: c.key, name: c.name, cuisine: c.cuisine, note, protein: proteinOf(c) });
  }
  // A course the menu names but Firdam has no recipe for yet stays empty: better than a dish that doesn't go.
  const skip = e.courses.filter((c) => m.courses[c] && !seed.some((d) => d.course === c));
  const menu = pickByRules(all, e, usualCuisines, rounds, seed, skip);
  const first = menu.find((d) => d.course === 'main') ?? menu[0];
  if (first) {
    first.menuTitle = m.title;
    first.menuCuisine = first.cuisine ?? m.cuisines[0];
  }
  return menu;
}

/** Cuisines that have at least one dish for this course, for "change the cuisine of this dish". */
export function cuisinesForCourse(all: MenuCandidate[], course: Course): string[] {
  return Array.from(new Set(all.filter((c) => c.cuisine && courseOf(c) === course).map((c) => c.cuisine!))).sort();
}

export type GuestStep = {
  /** Local date-time the step starts, "YYYY-MM-DDTHH:MM". */
  at: string;
  kind: 'shop' | 'ahead' | 'cook' | 'arrive';
  dishKey?: string;
  dishName?: string;
  label: string;
  minutes: number;
  /** Shop: how many things to buy. */
  count?: number;
};

const pad = (n: number) => String(n).padStart(2, '0');
function toStamp(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function fromStamp(s: string): Date {
  const [d, t] = s.split('T');
  const [y, m, day] = d.split('-').map(Number);
  const [h, min] = (t ?? '00:00').split(':').map(Number);
  return new Date(y, m - 1, day, h, min);
}
const addMin = (d: Date, m: number) => new Date(d.getTime() + m * 60_000);
/** Rounds down to the quarter hour, so times read like a person's plan. */
const quarter = (d: Date) => new Date(Math.floor(d.getTime() / 900_000) * 900_000);

const STAGE_FALLBACK = (minutes: number): StoredStage[] => [{ en: 'Cook', fr: 'Cuisiner', ar: 'الطهي', minutes: Math.max(15, minutes), aheadHours: 0 }];
/** Courses kept hot: their last step goes closest to the arrival. */
const HOT: Course[] = ['starter', 'main', 'side'];

/**
 * The plan, counted back from the arrival. Steps that can be done 8 h or more ahead go to the
 * evening before (from 19:00, one after the other); the rest is placed backwards from the arrival,
 * one cook at a time, keeping each recipe's rest times. Shopping is 2 days before (1 if that's past).
 */
export function guestPlan(
  e: GuestEvent,
  menu: (MenuDish & { stages: StoredStage[] | null; minutes: number })[],
  lang: string,
  now = new Date(),
  toBuy = 0
): GuestStep[] {
  const arrival = fromStamp(`${e.date}T${e.time}`);
  const label = (s: StoredStage) => (lang === 'fr' ? s.fr : lang === 'ar' ? s.ar : s.en) || s.en;
  const steps: GuestStep[] = [];

  type Job = { dish: (typeof menu)[number]; stage: StoredStage; index: number; last: boolean };
  const ahead: Job[] = [];
  const sameDay: Job[] = [];
  for (const dish of menu) {
    const stages = dish.stages?.length ? dish.stages : STAGE_FALLBACK(dish.minutes);
    stages.forEach((stage, index) => {
      const job = { dish, stage, index, last: index === stages.length - 1 };
      // Steps that keep 8 h or more (doughs, marinades, desserts) go to the evening before.
      (stage.aheadHours >= 8 ? ahead : sameDay).push(job);
    });
  }

  // Same day, backwards from the arrival: hot dishes' last steps first.
  const order = (j: Job) => (j.last ? (HOT.includes(j.dish.course) ? 0 : 1) : 2) * 100 - j.index;
  sameDay.sort((a, b) => order(a) - order(b));
  let cursor = addMin(arrival, -5);
  const latestEnd = new Map<string, Date>();
  const placed: { job: Job; start: Date }[] = [];
  for (const job of sameDay) {
    const limit = latestEnd.get(job.dish.key);
    const end = limit && limit < cursor ? limit : cursor;
    const start = quarter(addMin(end, -job.stage.minutes));
    placed.push({ job, start });
    cursor = start;
    // This dish's earlier step must end before this one, rest included.
    const prev = (job.dish.stages ?? [])[job.index - 1];
    latestEnd.set(job.dish.key, addMin(start, -Math.round((prev?.restHours ?? 0) * 60)));
  }

  // The evening before, in recipe order.
  let evening = fromStamp(`${toStamp(addMin(arrival, -24 * 60)).slice(0, 10)}T19:00`);
  const earliestSameDay = placed.reduce((m, p) => (p.start < m ? p.start : m), arrival);
  if (evening.getTime() + 60 * 60_000 > earliestSameDay.getTime() - 8 * 3600_000 && ahead.length) {
    // An early event (brunch): do the ahead work the evening before from 18:00.
    evening = addMin(evening, -60);
  }
  for (const job of ahead.sort((a, b) => a.index - b.index)) {
    steps.push({ at: toStamp(evening), kind: 'ahead', dishKey: job.dish.key, dishName: job.dish.name, label: label(job.stage), minutes: job.stage.minutes });
    evening = quarter(addMin(evening, job.stage.minutes + 14));
  }
  for (const p of placed) steps.push({ at: toStamp(p.start), kind: 'cook', dishKey: p.job.dish.key, dishName: p.job.dish.name, label: label(p.job.stage), minutes: p.job.stage.minutes });

  // Shopping: two days before at 10:00, or the day before, or now.
  const first = [...steps.map((s) => fromStamp(s.at)), arrival].reduce((m, d) => (d < m ? d : m));
  let shop = fromStamp(`${toStamp(addMin(arrival, -48 * 60)).slice(0, 10)}T10:00`);
  if (shop < now) shop = fromStamp(`${toStamp(addMin(arrival, -24 * 60)).slice(0, 10)}T10:00`);
  if (shop < now || shop > first) shop = quarter(now) < first ? quarter(now) : addMin(first, -60);
  steps.push({ at: toStamp(shop), kind: 'shop', label: '', minutes: 60, count: toBuy });

  steps.push({ at: toStamp(arrival), kind: 'arrive', label: 'Guests arrive', minutes: 0 });
  return steps.sort((a, b) => a.at.localeCompare(b.at) || (a.kind === 'arrive' ? 1 : 0) - (b.kind === 'arrive' ? 1 : 0));
}

/** Whether a step starts before now (the plan was made too late for it). */
export function isLate(s: GuestStep, now = new Date()): boolean {
  return s.kind !== 'arrive' && fromStamp(s.at) < now;
}

export { fromStamp, toStamp };

/** Guest jobs that start on `date` (YYYY-MM-DD), from saved visits, in time order. */
export function guestJobsOn(events: { event_date: string; adults: number; children: number; steps: GuestStep[] | null }[], date: string) {
  return events
    .flatMap((ev) => (ev.steps ?? []).filter((s) => s.at.slice(0, 10) === date).map((s) => ({ ...s, people: ev.adults + ev.children })))
    .sort((a, b) => a.at.localeCompare(b.at));
}
