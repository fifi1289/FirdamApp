// GENERATED from features/kitchen-setup/guests-core.ts by mobile/scripts/sync-shared.mjs — do not edit here.
/**
 * Guests: when they arrive, who is coming, which courses, then a menu and a plan
 * counted back from the arrival time. Shared by firdam.com and the app. Pure:
 * the screens give it recipes already safe for the family's and guests' allergies.
 */
import type { StoredStage } from './day-plan';

export const OCCASIONS = [
  { key: 'brunch', label: 'Brunch' },
  { key: 'lunch', label: 'Lunch' },
  { key: 'dinner', label: 'Dinner' },
  { key: 'iftar', label: 'Iftar' },
  { key: 'tea', label: 'Tea & sweets' },
] as const;
export type Occasion = (typeof OCCASIONS)[number]['key'];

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

/** The next Saturday (or today if it's the weekend and still morning), for "Weekend brunch". */
export function nextWeekendDay(now = new Date()): string {
  const d = new Date(now);
  const day = d.getDay();
  const morning = d.getHours() < 9;
  if (!((day === 6 || day === 0) && morning)) d.setDate(d.getDate() + ((6 - day + 7) % 7 || 7));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Weekend brunch for the family: the Guests flow, filled in. */
export function brunchPreset(family: { adults: number; children: number }, now = new Date()): GuestEvent {
  return { ...EMPTY_GUESTS, date: nextWeekendDay(now), time: '10:30', occasions: ['brunch'], adults: Math.max(1, family.adults), children: family.children, courses: ['main', 'side', 'drinks'] };
}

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
const MEAL_WORDS = /\b(dinner|special|chicken|lamb|beef|veal|meat|duck|turkey|confit|kefta|stuffed|noodles?|mince|qeema|keema|kofta|kebabs?|fish|salmon|tuna|shrimps?|prawns?|tagine|tajine|curry|stew|bowl|biryani|khichuri|couscous|chowder|(?:cheese)?burger|wrap|sandwich|omelet+e?|pasta)\b/i;
const DRINK = /\b(juice|tea|chai|coffee|kahwe?|qahwa|cocoa|hot chocolate|sahlab|salep|smoothie|milkshake|lemonade|latte|karak|ayran|lassi|sharbat|sherbet|qamar ?al ?din|jallab|tamarind drink|sobia|hibiscus|karkade)\b/i;
const BAKED = /\b(scones?|cakes?|biscuits?|cookies?|sandwich(es)?|buns?)\b/i;
const SWEET = /\b(sweet|honey|syrup|sugar|chocolate|caramel|cake|cookies?|halwa|halva|pudding|jam|candy|dates?)\b/i;
const SPICY = /\b(harissa|chil+i|chile|cayenne|jalape[nñ]o|spicy|hot sauce|sriracha|piri)\b/i;

/** Which course a recipe can be served as. */
export function courseOf(c: MenuCandidate): Course | null {
  const t = (c.mealType ?? '').toLowerCase();
  const name = c.name;
  if (t.includes('drink') || (DRINK.test(name) && !BAKED.test(name) && (t.includes('snack') || t.includes('breakfast')))) return 'drinks';
  if (t.includes('dessert') || (t.includes('snack') && SWEET.test(name))) return 'dessert';
  if (t.includes('homemade')) return null;
  if (SOUP.test(name)) return /\b(with (pounded|fufu|rice|eba|ugali)|dinner|noodles?|meatballs?)\b/i.test(name) ? 'main' : 'starter';
  if (STARTER.test(name) && !/\b(plate|platter|dinner)\b/i.test(name)) return 'starter';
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

export type MenuDish = { course: Course; key: string; name: string; cuisine?: string | null; note?: string };

/**
 * One dish per course (a second, vegetarian main when a vegetarian guest is coming and the
 * main isn't). `rounds` changes one course's suggestion ("Another idea").
 */
export function pickMenu(all: MenuCandidate[], e: GuestEvent, usualCuisines: string[] = [], rounds: Partial<Record<Course, number>> = {}): MenuDish[] {
  const liked = e.cuisines.length ? e.cuisines : usualCuisines;
  const seen = new Set<string>();
  const menu: MenuDish[] = [];
  // At a brunch the "side" is a second breakfast dish: breads, pancakes, msemen.
  // The cuisines a course may come from: its own pick, else the visit's, else any.
  const wanted = (course: Course): string[] => (e.courseCuisines?.[course] ? [e.courseCuisines[course]!] : e.cuisines);
  const fromWanted = (c: MenuCandidate, course: Course) => {
    const w = wanted(course);
    return !w.length || (c.cuisine != null && w.includes(c.cuisine));
  };
  const pickBrunchSide = (round: number) => {
    const pool = all.filter((c) => (c.mealType ?? '').toLowerCase().includes('breakfast') && !seen.has(base(c.name)) && fromWanted(c, 'side'));
    if (!pool.length) return null;
    const sorted = [...pool].sort((a, b) => (liked.includes(a.cuisine ?? '') ? -3 : 0) + jitter(a.key, round + 7) * 3 - ((liked.includes(b.cuisine ?? '') ? -3 : 0) + jitter(b.key, round + 7) * 3));
    const c = sorted[round % sorted.length];
    seen.add(base(c.name));
    return c;
  };
  const pick = (course: Course, filter: (c: MenuCandidate) => boolean, round: number) => {
    const pool = all
      .filter((c) => courseOf(c) === course && filter(c) && fitsOccasion(c, course, e.occasions))
      .filter((c) => !e.needs.includes('mild') || !SPICY.test([c.name, ...c.ingredients].join(' ')))
      .filter((c) => fromWanted(c, course))
      .filter((c) => !seen.has(base(c.name)));
    if (!pool.length) return null;
    const score = (c: MenuCandidate) =>
      (liked.length && c.cuisine && liked.includes(c.cuisine) ? -3 : 0) +
      (e.needs.includes('diabetic') && course === 'dessert' && c.lowSugar ? -4 : 0) +
      (c.tags.some((t) => /iftar|ramadan/i.test(t)) && e.occasions.includes('iftar') ? -2 : 0) +
      (c.tags.some((t) => /brunch|weekend/i.test(t)) && e.occasions.includes('brunch') ? -2 : 0) +
      (c.tags.some((t) => /eid|guests?/i.test(t)) ? -1 : 0) +
      jitter(c.key, round) * 3;
    const sorted = [...pool].sort((a, b) => score(a) - score(b));
    const c = sorted[round % sorted.length];
    seen.add(base(c.name));
    return c;
  };
  const brunchOnly = e.occasions.length === 1 && e.occasions[0] === 'brunch';
  for (const course of e.courses) {
    const c =
      brunchOnly && course === 'side'
        ? pickBrunchSide(rounds.side ?? 0)
        : pick(course, () => true, rounds[course] ?? 0);
    if (!c) continue;
    const note =
      course === 'dessert' && e.needs.includes('diabetic') ? (c.lowSugar ? 'Lower in sugar' : 'Keep some fruit for the diabetic guest') : undefined;
    menu.push({ course, key: c.key, name: c.name, cuisine: c.cuisine, note });
    if (course === 'main' && e.needs.includes('vegetarian') && !c.vegetarian) {
      const v = pick('main', (x) => x.vegetarian, rounds.main ?? 0);
      if (v) menu.push({ course, key: v.key, name: v.name, cuisine: v.cuisine, note: 'For the vegetarian guest' });
    }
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
