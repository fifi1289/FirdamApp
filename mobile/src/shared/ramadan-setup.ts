// GENERATED from features/ramadan/ramadan-setup.ts by mobile/scripts/sync-shared.mjs — do not edit here.
import { fromStamp, toStamp } from './guests-core';
import type { StoredStage } from './day-plan';
import { IFTAR_COURSES, TWO_DAY_SLOTS, courseMinutes, readyMinutes, type IftarCourse, type RamadanDay, type RamadanSlot } from './ramadan-plan';

/**
 * Your Ramadan: the family's answers (cuisines, who is fasting, when they cook,
 * health needs, iftar courses) and the day's jobs worked out from them, counted
 * back from maghrib for iftar and from fajr for suhoor. Shared by the website
 * and the app (sync-shared.mjs). Every choice has an icon (objects only).
 */

export type CookTime = 'afternoon' | 'night' | 'suhoor' | 'weekend';
export type RamadanHealth = 'diabetes' | 'blood-pressure' | 'pregnant';

export interface RamadanSettings {
  cuisines: string[];
  /** Fasting: who eats suhoor. */
  adults: number;
  children: number;
  /** Cooking for at iftar (fasting or not), for the right quantities. */
  iftarAdults: number;
  iftarChildren: number;
  cookTimes: CookTime[];
  health: RamadanHealth[];
  courses: IftarCourse[];
  balancedSuhoor: boolean;
  reminders: boolean;
  /** Hands-on minutes the family has before iftar. */
  kitchenMinutes: number;
  /** "day:slot" → recipe id swapped in. */
  swaps: Record<string, string>;
}

export const DEFAULT_RAMADAN: RamadanSettings = {
  cuisines: [],
  adults: 2,
  children: 0,
  iftarAdults: 2,
  iftarChildren: 0,
  cookTimes: ['afternoon'],
  health: [],
  courses: [...IFTAR_COURSES],
  balancedSuhoor: true,
  reminders: true,
  kitchenMinutes: 60,
  swaps: {},
};

export const KITCHEN_TIMES = [45, 60, 90, 120] as const;

/** The row in ramadan_settings → settings (missing answers take the defaults). */
export function readRamadanSettings(row: Partial<Record<string, unknown>> | null | undefined): RamadanSettings | null {
  if (!row) return null;
  const arr = <T,>(v: unknown, fallback: T[]) => (Array.isArray(v) ? (v as T[]) : fallback);
  return {
    cuisines: arr<string>(row.cuisines, []),
    adults: typeof row.adults === 'number' ? row.adults : DEFAULT_RAMADAN.adults,
    children: typeof row.children === 'number' ? row.children : 0,
    iftarAdults: typeof row.iftar_adults === 'number' ? row.iftar_adults : typeof row.adults === 'number' ? row.adults : DEFAULT_RAMADAN.adults,
    iftarChildren: typeof row.iftar_children === 'number' ? row.iftar_children : typeof row.children === 'number' ? row.children : 0,
    cookTimes: arr<CookTime>(row.cook_times, DEFAULT_RAMADAN.cookTimes),
    health: arr<RamadanHealth>(row.health, []),
    courses: arr<IftarCourse>(row.courses, DEFAULT_RAMADAN.courses).filter((c) => IFTAR_COURSES.includes(c)),
    balancedSuhoor: row.balanced_suhoor !== false,
    reminders: row.reminders !== false,
    kitchenMinutes: typeof row.kitchen_minutes === 'number' ? row.kitchen_minutes : DEFAULT_RAMADAN.kitchenMinutes,
    swaps: (row.swaps && typeof row.swaps === 'object' ? row.swaps : {}) as Record<string, string>,
  };
}

/** Settings → the row to save. */
export function ramadanSettingsRow(s: RamadanSettings) {
  return {
    cuisines: s.cuisines,
    adults: s.adults,
    children: s.children,
    iftar_adults: s.iftarAdults,
    iftar_children: s.iftarChildren,
    cook_times: s.cookTimes,
    health: s.health,
    courses: s.courses,
    balanced_suhoor: s.balancedSuhoor,
    reminders: s.reminders,
    kitchen_minutes: s.kitchenMinutes,
    swaps: s.swaps,
    updated_at: new Date().toISOString(),
  };
}

/** Line-icon paths (24×24, stroke), objects only. */
export const SETUP_ICONS = {
  sun: ['M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0', 'M12 2v2', 'M12 20v2', 'm4.93 4.93 1.41 1.41', 'm17.66 17.66 1.41 1.41', 'M2 12h2', 'M20 12h2', 'm6.34 17.66-1.41 1.41', 'm19.07 4.93-1.41 1.41'],
  moon: ['M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9'],
  alarm: ['M20 13a8 8 0 1 1-16 0 8 8 0 0 1 16 0', 'M12 9v4l2 2', 'M5 3 2 6', 'm22 6-3-3'],
  calendar: ['M8 2v4', 'M16 2v4', 'M3 10h18', 'M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z'],
  drop: ['M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z'],
  heart: ['M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z'],
  bottle: ['M8 2h8', 'M9 2v2.8a4 4 0 0 1-.7 2.2l-.6 1A4 4 0 0 0 7 10.2V20a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2v-9.8a4 4 0 0 0-.7-2.2l-.6-1A4 4 0 0 1 15 4.8V2', 'M7 15a6.5 6.5 0 0 1 5 0 6.5 6.5 0 0 0 5 0'],
  check: ['M20 6 9 17l-5-5'],
  cup: ['M17 8h1a4 4 0 1 1 0 8h-1', 'M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z', 'M6 2v2', 'M10 2v2', 'M14 2v2'],
  soup: ['M12 21a9 9 0 0 0 9-9H3a9 9 0 0 0 9 9Z', 'M7 21h10', 'M8 3c.3.4.8.9.7 1.6-.1.8-.9 1.2-1 2 0 .7.3 1.2.7 1.6', 'M12 3c.3.4.8.9.7 1.6-.1.8-.9 1.2-1 2 0 .7.3 1.2.7 1.6', 'M16 3c.3.4.8.9.7 1.6-.1.8-.9 1.2-1 2 0 .7.3 1.2.7 1.6'],
  leaf: ['M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z', 'M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12'],
  plate: ['M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0', 'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0'],
  cake: ['M20 21v-8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8', 'M4 16s.5-1 2-1 2.5 2 4 2 2.5-2 4-2 2.5 2 4 2 2-1 2-1', 'M2 21h20', 'M7 8v3', 'M12 8v3', 'M17 8v3', 'M7 4h.01', 'M12 4h.01', 'M17 4h.01'],
  egg: ['M12 22c6.23-.05 7.87-5.57 7.5-10-.36-4.34-3.95-9.96-7.5-10-3.55.04-7.14 5.66-7.5 10-.37 4.43 1.27 9.95 7.5 10z'],
  bell: ['M10.3 21a2 2 0 0 0 3.4 0', 'M3.3 15.3A1 1 0 0 0 4 17h16a1 1 0 0 0 .7-1.7C19.4 14 18 12.5 18 8A6 6 0 0 0 6 8c0 4.5-1.4 6-2.7 7.3'],
  bowlBig: ['M12 21a9 9 0 0 0 9-9H3a9 9 0 0 0 9 9Z', 'M7 21h10'],
  bowlSmall: ['M12 20a6 6 0 0 0 6-6H6a6 6 0 0 0 6 6Z', 'M9 20h6'],
  bag: ['M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z', 'M3 6h18', 'M16 10a4 4 0 0 1-8 0'],
  book: ['M12 7v14', 'M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z'],
  utensils: ['M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2', 'M7 2v20', 'M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7'],
  gift: ['M4 8h16a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z', 'M12 8v13', 'M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7', 'M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5'],
  pencil: ['M21.17 6.81a1 1 0 0 0-3.99-3.99L3.84 16.17a2 2 0 0 0-.5.83l-1.32 4.35a.5.5 0 0 0 .62.62l4.35-1.32a2 2 0 0 0 .83-.5z'],
} as const;
export type SetupIcon = keyof typeof SETUP_ICONS;

export const COOK_TIMES: { key: CookTime; label: string; sub: string; icon: SetupIcon }[] = [
  { key: 'afternoon', label: 'Before maghrib', sub: 'Cook iftar the same afternoon', icon: 'sun' },
  { key: 'night', label: 'The night before', sub: 'After iftar, for the next day', icon: 'moon' },
  { key: 'suhoor', label: 'Fresh at suhoor', sub: 'Quick dishes before fajr', icon: 'alarm' },
  { key: 'weekend', label: 'Weekend batch', sub: 'Soups and freezer dishes', icon: 'calendar' },
];

export const RAMADAN_HEALTH: { key: RamadanHealth; label: string; icon: SetupIcon }[] = [
  { key: 'diabetes', label: 'Diabetes', icon: 'drop' },
  { key: 'blood-pressure', label: 'High blood pressure', icon: 'heart' },
  { key: 'pregnant', label: 'Pregnant or breastfeeding', icon: 'bottle' },
];

export const COURSE_ICON: Record<RamadanSlot, SetupIcon> = {
  suhoor: 'egg',
  drink: 'cup',
  soup: 'soup',
  starter: 'leaf',
  main: 'plate',
  dessert: 'cake',
};

/** What each health need changes, said plainly under the choice. */
export function healthNotes(health: RamadanHealth[]): string[] {
  const notes: string[] = [];
  if (health.includes('diabetes')) notes.push('Desserts, drinks and suhoor lower in sugar.');
  if (health.includes('blood-pressure')) notes.push('Dishes lower in salt.');
  if (health.includes('pregnant')) notes.push('Pregnant and breastfeeding women may be excused from fasting if they fear harm to themselves or the baby.');
  if (health.length) notes.push('With a health condition, check with your doctor before fasting.');
  return notes;
}

/** Portions to cook for iftar: everyone at the table; children eat about ¾ of an adult portion. */
export const ramadanPortions = (s: Pick<RamadanSettings, 'iftarAdults' | 'iftarChildren'>) => Math.max(1, s.iftarAdults + s.iftarChildren * 0.75);
/** Portions for suhoor: only those fasting. */
export const suhoorPortions = (s: Pick<RamadanSettings, 'adults' | 'children'>) => Math.max(1, s.adults + s.children * 0.75);

export type RamadanJob = {
  /** Local "YYYY-MM-DDTHH:MM". */
  at: string;
  kind: 'iftar' | 'suhoor' | 'ahead' | 'batch' | 'maghrib' | 'fajr';
  label: string;
  dishName?: string;
  recipeId?: string;
  /** Hands-on minutes. */
  minutes: number;
  /** Minutes until it's ready (simmering, baking), when longer than the hands-on part. */
  readyIn?: number;
};

const addMin = (d: Date, m: number) => new Date(d.getTime() + m * 60_000);
const quarter = (d: Date) => new Date(Math.floor(d.getTime() / 900_000) * 900_000);
const START: Record<IftarCourse, string> = {
  drink: 'Make the drink',
  soup: 'Start the soup',
  starter: 'Make the starter',
  main: 'Start the main',
  dessert: 'Make the dessert',
};
/** Served fresh: ready right at maghrib (tea and juice too). The rest can be made earlier. */
const HOT: IftarCourse[] = ['drink', 'soup', 'main'];

/**
 * The jobs for one day of Ramadan, in time order. Iftar is counted back from maghrib
 * with one cook: each dish's hands-on part doesn't overlap another's, while simmering
 * and baking run on their own. Soup and dessert are made for two days on their first
 * day. In the evening (from 1½ hours after maghrib): at most one short make-ahead step for
 * tomorrow (marinating, soaking) and suhoor if it isn't made fresh before fajr.
 */
export function ramadanJobs(
  day: RamadanDay,
  times: { maghrib: string; fajrTomorrow?: string | null },
  stages: Map<string, StoredStage[] | null>,
  s: RamadanSettings,
  lang: string,
  opts: { tomorrow?: RamadanDay | null; tomorrowMaghrib?: string | null; weekAhead?: RamadanDay[]; makeAhead?: Set<string> } = {}
): RamadanJob[] {
  const jobs: RamadanJob[] = [];
  const portions = ramadanPortions(s);
  const label = (st: StoredStage) => (lang === 'fr' ? st.fr : lang === 'ar' ? st.ar : st.en) || st.en;
  const maghrib = fromStamp(`${day.date}T${times.maghrib}`);
  const nightBefore = s.cookTimes.includes('night') && !s.cookTimes.includes('afternoon');

  type Dish = { c: IftarCourse; r: NonNullable<RamadanDay[IftarCourse]>; active: number; ready: number };
  const dishesOf = (d: RamadanDay): Dish[] =>
    s.courses
      .filter((c) => d[c] && !d.again[c])
      .map((c) => {
        const batches = TWO_DAY_SLOTS.includes(c) ? 2 : 1;
        const r = d[c]!;
        return { c, r, active: courseMinutes(c, r, portions, batches), ready: Math.max(readyMinutes(r, portions, batches), courseMinutes(c, r, portions, batches)) };
      });

  // Iftar, backwards from 5 minutes before maghrib: hot dishes last, longest first further back.
  const placeIftar = (dishes: Dish[], end: Date): RamadanJob[] => {
    const out: RamadanJob[] = [];
    let cursor = addMin(end, -5);
    const hot = dishes.filter((x) => HOT.includes(x.c)).sort((a, b) => a.ready - b.ready);
    const cold = dishes.filter((x) => !HOT.includes(x.c)).sort((a, b) => a.ready - b.ready);
    for (const x of [...hot, ...cold]) {
      const latest = addMin(end, -5 - x.ready);
      const start = quarter(new Date(Math.min(latest.getTime(), addMin(cursor, -x.active).getTime())));
      out.push({ at: toStamp(start), kind: 'iftar', label: START[x.c], dishName: x.r.name, recipeId: x.r.id, minutes: x.active, readyIn: x.ready > x.active + 5 ? x.ready : undefined });
      cursor = start;
    }
    return out;
  };

  if (!nightBefore) jobs.push(...placeIftar(dishesOf(day), maghrib));
  // Leftovers from yesterday's batch: nothing to cook, just to warm.
  for (const c of s.courses) if (day[c] && day.again[c]) jobs.push({ at: toStamp(addMin(maghrib, -20)), kind: 'iftar', label: c === 'soup' ? 'Warm yesterday\'s soup' : 'Serve yesterday\'s dessert', dishName: day[c]!.name, recipeId: day[c]!.id, minutes: 5 });
  jobs.push({ at: toStamp(maghrib), kind: 'maghrib', label: 'Maghrib: break your fast', minutes: 0 });

  // This evening, from 1½ hours after maghrib, one job after another, kept short.
  let evening = addMin(maghrib, 90);
  const tonight = (j: Omit<RamadanJob, 'at'>) => {
    jobs.push({ ...j, at: toStamp(quarter(evening)) });
    evening = addMin(evening, j.minutes + 10);
  };
  if (opts.tomorrow) {
    if (nightBefore) {
      // "The night before": tomorrow's iftar cooked tonight, warmed at maghrib.
      for (const x of dishesOf(opts.tomorrow)) tonight({ kind: 'ahead', label: START[x.c], dishName: x.r.name, recipeId: x.r.id, minutes: x.active, readyIn: x.ready > x.active + 5 ? x.ready : undefined });
    } else {
      // Only one short step that needs the night (marinating, soaking), 15 minutes at most.
      const ahead = dishesOf(opts.tomorrow)
        .flatMap((x) => (stages.get(x.r.id) ?? []).filter((st) => st.aheadHours >= 8 && st.minutes <= 15).map((st) => ({ x, st })))
        .slice(0, 1);
      for (const { x, st } of ahead) tonight({ kind: 'ahead', label: label(st), dishName: x.r.name, recipeId: x.r.id, minutes: st.minutes });
    }
  }

  // Suhoor for tomorrow morning: fresh before fajr, or made tonight.
  if (opts.tomorrow?.suhoor) {
    const r = opts.tomorrow.suhoor;
    const minutes = courseMinutes('suhoor', r, suhoorPortions(s));
    // Fresh when the family chose it, or when the dish can't wait overnight (eggs, pancakes).
    const fresh = (s.cookTimes.includes('suhoor') && minutesOf(r) <= 30) || (opts.makeAhead ? !opts.makeAhead.has(r.id) : false);
    if (fresh && times.fajrTomorrow) {
      const fajr = fromStamp(`${opts.tomorrow.date}T${times.fajrTomorrow}`);
      // Ready 30 minutes before fajr, to eat in peace.
      jobs.push({ at: toStamp(quarter(addMin(fajr, -30 - Math.max(minutes, minutesOf(r))))), kind: 'suhoor', label: 'Make suhoor', dishName: r.name, recipeId: r.id, minutes });
      jobs.push({ at: toStamp(fajr), kind: 'fajr', label: 'Fajr: suhoor ends', minutes: 0 });
    } else {
      tonight({ kind: 'suhoor', label: 'Prepare suhoor for tomorrow', dishName: r.name, recipeId: r.id, minutes });
    }
  }

  // Weekend batch: on Saturday late morning, the coming week's soups to freeze.
  if (s.cookTimes.includes('weekend') && new Date(`${day.date}T12:00:00`).getDay() === 6 && opts.weekAhead?.length) {
    const soups = Array.from(new Map(opts.weekAhead.flatMap((d) => (d.soup && !d.again.soup ? [[d.soup.id, d.soup] as const] : []))).values()).slice(0, 2);
    let at = fromStamp(`${day.date}T11:00`);
    for (const r of soups) {
      const minutes = courseMinutes('soup', r, portions, 2);
      jobs.push({ at: toStamp(at), kind: 'batch', label: 'Batch-cook and freeze', dishName: r.name, recipeId: r.id, minutes, readyIn: readyMinutes(r, portions, 2) });
      at = quarter(addMin(at, minutes + 10));
    }
  }
  return jobs.sort((a, b) => a.at.localeCompare(b.at));
}

const minutesOf = (r: { prep_time_minutes?: number | null; cook_time_minutes?: number | null }) => (r.prep_time_minutes ?? 0) + (r.cook_time_minutes ?? 0);
