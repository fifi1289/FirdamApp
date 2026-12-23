// GENERATED from features/ramadan/ramadan-setup.ts by mobile/scripts/sync-shared.mjs — do not edit here.
import { fromStamp, guestPlan, toStamp, type Course } from './guests-core';
import type { StoredStage } from './day-plan';
import { IFTAR_COURSES, type IftarCourse, type RamadanDay, type RamadanSlot } from './ramadan-plan';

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
  adults: number;
  children: number;
  cookTimes: CookTime[];
  health: RamadanHealth[];
  courses: IftarCourse[];
  balancedSuhoor: boolean;
  reminders: boolean;
  /** "day:slot" → recipe id swapped in. */
  swaps: Record<string, string>;
}

export const DEFAULT_RAMADAN: RamadanSettings = {
  cuisines: [],
  adults: 2,
  children: 0,
  cookTimes: ['afternoon'],
  health: [],
  courses: [...IFTAR_COURSES],
  balancedSuhoor: true,
  reminders: true,
  swaps: {},
};

/** The row in ramadan_settings → settings (missing answers take the defaults). */
export function readRamadanSettings(row: Partial<Record<string, unknown>> | null | undefined): RamadanSettings | null {
  if (!row) return null;
  const arr = <T,>(v: unknown, fallback: T[]) => (Array.isArray(v) ? (v as T[]) : fallback);
  return {
    cuisines: arr<string>(row.cuisines, []),
    adults: typeof row.adults === 'number' ? row.adults : DEFAULT_RAMADAN.adults,
    children: typeof row.children === 'number' ? row.children : 0,
    cookTimes: arr<CookTime>(row.cook_times, DEFAULT_RAMADAN.cookTimes),
    health: arr<RamadanHealth>(row.health, []),
    courses: arr<IftarCourse>(row.courses, DEFAULT_RAMADAN.courses).filter((c) => IFTAR_COURSES.includes(c)),
    balancedSuhoor: row.balanced_suhoor !== false,
    reminders: row.reminders !== false,
    swaps: (row.swaps && typeof row.swaps === 'object' ? row.swaps : {}) as Record<string, string>,
  };
}

/** Settings → the row to save. */
export function ramadanSettingsRow(s: RamadanSettings) {
  return {
    cuisines: s.cuisines,
    adults: s.adults,
    children: s.children,
    cook_times: s.cookTimes,
    health: s.health,
    courses: s.courses,
    balanced_suhoor: s.balancedSuhoor,
    reminders: s.reminders,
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

/** Portions to cook for iftar and suhoor: children eat about ¾ of an adult portion. */
export const ramadanPortions = (s: Pick<RamadanSettings, 'adults' | 'children'>) => Math.max(1, s.adults + s.children * 0.75);

export type RamadanJob = {
  /** Local "YYYY-MM-DDTHH:MM". */
  at: string;
  kind: 'iftar' | 'suhoor' | 'ahead' | 'batch' | 'maghrib' | 'fajr';
  label: string;
  dishName?: string;
  recipeId?: string;
  minutes: number;
};

const ICON_COURSE: Record<IftarCourse, Course> = { drink: 'drinks', soup: 'starter', starter: 'side', main: 'main', dessert: 'dessert' };
const addMin = (d: Date, m: number) => new Date(d.getTime() + m * 60_000);
const quarter = (d: Date) => new Date(Math.floor(d.getTime() / 900_000) * 900_000);

/**
 * The jobs for one day of Ramadan, in time order:
 *  - iftar, counted back from maghrib (or the evening before for "The night before",
 *    and for steps that keep 8 h or more);
 *  - suhoor, made tonight after iftar, or fresh before fajr ("Fresh at suhoor");
 *  - on Saturdays with "Weekend batch", the week's soups cooked and frozen.
 * `tomorrow` gives tomorrow's iftar steps that belong to this evening.
 */
export function ramadanJobs(
  day: RamadanDay,
  times: { maghrib: string; fajrTomorrow?: string | null },
  stages: Map<string, StoredStage[] | null>,
  s: RamadanSettings,
  lang: string,
  opts: { tomorrow?: RamadanDay | null; tomorrowMaghrib?: string | null; weekAhead?: RamadanDay[] } = {}
): RamadanJob[] {
  const jobs: RamadanJob[] = [];
  const iftarDishes = (d: RamadanDay) =>
    s.courses
      .map((c) => ({ c, r: d[c] }))
      .filter((x): x is { c: IftarCourse; r: NonNullable<RamadanDay[IftarCourse]> } => !!x.r)
      .map(({ c, r }) => ({ course: ICON_COURSE[c], key: `${c}:${r.id}`, name: r.name, stages: stages.get(r.id) ?? null, minutes: (r.prep_time_minutes ?? 0) + (r.cook_time_minutes ?? 0) }));
  const plan = (d: RamadanDay, maghrib: string) =>
    guestPlan(
      { date: d.date, time: maghrib, occasions: ['iftar'], adults: s.adults, children: s.children, allergies: [], needs: [], courses: [], cuisines: [] },
      iftarDishes(d),
      lang
    ).filter((x) => x.kind === 'cook' || x.kind === 'ahead');
  const idOf = (key?: string) => key?.split(':')[1];

  // Today's iftar.
  const nightBefore = s.cookTimes.includes('night') && !s.cookTimes.includes('afternoon');
  for (const x of plan(day, times.maghrib)) {
    // Cooked the night before: those steps were yesterday's jobs.
    if (x.at.slice(0, 10) !== day.date) continue;
    if (nightBefore && x.kind === 'cook') continue;
    jobs.push({ at: x.at, kind: x.kind === 'ahead' ? 'ahead' : 'iftar', label: x.label, dishName: x.dishName, recipeId: idOf(x.dishKey), minutes: x.minutes });
  }
  // This evening, from 1½ hours after maghrib (iftar eaten, maghrib prayed), one job after another:
  // tomorrow's make-ahead steps, then suhoor if it's made tonight.
  let evening = fromStamp(`${day.date}T${addHM(times.maghrib, 90)}`);
  const tonightJob = (j: Omit<RamadanJob, 'at'>) => {
    jobs.push({ ...j, at: toStamp(evening) });
    evening = quarter(addMin(evening, j.minutes + 14));
  };
  if (opts.tomorrow && opts.tomorrowMaghrib) {
    for (const x of plan(opts.tomorrow, opts.tomorrowMaghrib)) {
      const tonight = x.at.slice(0, 10) === day.date;
      if (!tonight && !(nightBefore && x.kind === 'cook')) continue;
      tonightJob({ kind: 'ahead', label: x.label, dishName: x.dishName, recipeId: idOf(x.dishKey), minutes: x.minutes });
    }
  }
  jobs.push({ at: `${day.date}T${times.maghrib}`, kind: 'maghrib', label: 'Maghrib: break your fast', minutes: 0 });

  // Suhoor for tomorrow morning.
  if (opts.tomorrow?.suhoor) {
    const r = opts.tomorrow.suhoor;
    const minutes = Math.max(10, (r.prep_time_minutes ?? 0) + (r.cook_time_minutes ?? 0));
    const fresh = s.cookTimes.includes('suhoor') && minutes <= 30;
    if (fresh && times.fajrTomorrow) {
      const fajr = fromStamp(`${opts.tomorrow.date}T${times.fajrTomorrow}`);
      // Ready 30 minutes before fajr, to eat in peace.
      jobs.push({ at: toStamp(quarter(addMin(fajr, -30 - minutes))), kind: 'suhoor', label: 'Make suhoor', dishName: r.name, recipeId: r.id, minutes });
      jobs.push({ at: toStamp(fajr), kind: 'fajr', label: 'Fajr: suhoor ends', minutes: 0 });
    } else {
      tonightJob({ kind: 'suhoor', label: 'Prepare suhoor for tomorrow', dishName: r.name, recipeId: r.id, minutes });
    }
  }

  // Weekend batch: on Saturday, the coming week's soups.
  if (s.cookTimes.includes('weekend') && new Date(`${day.date}T12:00:00`).getDay() === 6 && opts.weekAhead?.length) {
    const soups = Array.from(new Map(opts.weekAhead.flatMap((d) => (d.soup ? [[d.soup.id, d.soup] as const] : []))).values()).slice(0, 3);
    let at = fromStamp(`${day.date}T11:00`);
    for (const r of soups) {
      const minutes = Math.max(20, (r.prep_time_minutes ?? 0) + (r.cook_time_minutes ?? 0));
      jobs.push({ at: toStamp(at), kind: 'batch', label: 'Batch-cook and freeze', dishName: r.name, recipeId: r.id, minutes });
      at = quarter(addMin(at, minutes + 14));
    }
  }
  return jobs.sort((a, b) => a.at.localeCompare(b.at));
}

/** "HH:MM" plus minutes, as "HH:MM" (same day, capped at 23:45). */
function addHM(hm: string, minutes: number): string {
  const [h, m] = hm.split(':').map(Number);
  const t = Math.min(23 * 60 + 45, h! * 60 + m! + minutes);
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}
