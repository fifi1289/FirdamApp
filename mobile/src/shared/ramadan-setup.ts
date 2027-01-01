// GENERATED from features/ramadan/ramadan-setup.ts by mobile/scripts/sync-shared.mjs — do not edit here.
import { fromStamp, toStamp } from './guests-core';
import type { StoredStage } from './day-plan';
import { EVENING_PREP_MAX, IFTAR_COURSES, TWO_DAY_SLOTS, courseMinutes, readyMinutes, type IftarCourse, type RamadanDay, type RamadanSlot } from './ramadan-plan';

/**
 * Your Ramadan: the family's answers (cuisines, who is fasting, when they cook,
 * health needs, iftar courses) and the day's jobs worked out from them, counted
 * back from maghrib for iftar and from fajr for suhoor. Shared by the website
 * and the app (sync-shared.mjs). Every choice has an icon (objects only).
 */

export type CookTime = 'afternoon' | 'night' | 'suhoor' | 'weekend';
export type RamadanHealth = 'diabetes' | 'blood-pressure' | 'pregnant';
/** When someone is home to cook on weekdays. */
export type HomeFrom = 'allday' | 'noon' | 'three' | 'five' | 'maghrib' | 'shifts';
/** Something that keeps the cook out of the kitchen at a set time. */
export type BusyKind = 'work' | 'school' | 'class' | 'children' | 'mosque' | 'other';
/** A busy time on one day of the week, "HH:MM" to "HH:MM". */
export type BusyTime = { kind: BusyKind; from: string; to: string };
export const BUSY_KINDS: { key: BusyKind; label: string; icon: SetupIcon }[] = [
  { key: 'work', label: 'Work', icon: 'briefcase' },
  { key: 'school', label: 'School run', icon: 'backpack' },
  { key: 'class', label: 'A class or lesson', icon: 'book' },
  { key: 'children', label: "Children's activities", icon: 'star' },
  { key: 'mosque', label: 'At the mosque', icon: 'dome' },
  { key: 'other', label: 'Something else', icon: 'alarm' },
];
/** Days of the week, Sunday first (as Date.getDay()). */
export const WEEK_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
/** What fills the evenings after iftar. */
export type Evening = 'taraweeh-mosque' | 'taraweeh-home' | 'quran' | 'children' | 'visits' | 'work';
export type Freezer = 'none' | 'small' | 'full';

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
  homeFrom: HomeFrom;
  evenings: Evening[];
  freezer: Freezer;
  /** The last ten nights lighter: freezer meals and short dishes, more time for worship. */
  lastTen: boolean;
  /** Optional busy times for each day of the week, Sunday first (null: from homeFrom and evenings). */
  week: BusyTime[][] | null;
  /** "day:slot" → recipe id swapped in. */
  swaps: Record<string, string>;
  dayEaters: DayEaters;
}

/**
 * People at home who eat during the day (a child, an elderly person, someone ill…):
 * how many, and whether all Ramadan (planned and shopped for) or only some days.
 * No names and no reason.
 */
export interface DayEaters {
  adults: number;
  children: number;
  adultsAll: boolean;
  childrenAll: boolean;
}
export const NO_DAY_EATERS: DayEaters = { adults: 0, children: 0, adultsAll: false, childrenAll: false };

function readDayEaters(v: unknown): DayEaters {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const count = (x: unknown) => (typeof x === 'number' && x > 0 ? Math.min(30, Math.round(x)) : 0);
  return { adults: count(o.adults), children: count(o.children), adultsAll: o.adultsAll === true, childrenAll: o.childrenAll === true };
}

/** Portions for those eating all Ramadan (a child eats about ¾), 0 when nobody does. */
export function dayPortions(e: DayEaters): number {
  return Math.ceil((e.adultsAll ? e.adults : 0) + (e.childrenAll ? e.children : 0) * 0.75);
}

/** Someone only eats on some days: offer the "Someone is eating today" button. */
export const someDays = (e: DayEaters) => (e.adults > 0 && !e.adultsAll) || (e.children > 0 && !e.childrenAll);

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
  homeFrom: 'allday',
  evenings: [],
  freezer: 'small',
  lastTen: false,
  swaps: {},
  week: null,
  dayEaters: NO_DAY_EATERS,
};

export const KITCHEN_TIMES = [45, 60, 90, 120] as const;

/** The row in ramadan_settings → settings (missing answers take the defaults). */
export function readRamadanSettings(row: Partial<Record<string, unknown>> | null | undefined): RamadanSettings | null {
  if (!row) return null;
  const arr = <T>(v: unknown, fallback: T[]) => (Array.isArray(v) ? (v as T[]) : fallback);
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
    homeFrom: HOME_FROM.some((h) => h.key === row.home_from) ? (row.home_from as HomeFrom) : DEFAULT_RAMADAN.homeFrom,
    evenings: arr<Evening>(row.evenings, []).filter((e) => EVENINGS.some((x) => x.key === e)),
    freezer: row.freezer === 'none' || row.freezer === 'full' ? row.freezer : 'small',
    lastTen: row.last_ten === true,
    week: readWeek(row.week),
    swaps: (row.swaps && typeof row.swaps === 'object' ? row.swaps : {}) as Record<string, string>,
    dayEaters: readDayEaters(row.day_eaters),
  };
}

/** A saved week: seven days of valid busy times, or null. */
function readWeek(v: unknown): BusyTime[][] | null {
  if (!Array.isArray(v) || v.length !== 7) return null;
  const time = /^([01]\d|2[0-3]):[0-5]\d$/;
  return v.map((day) =>
    (Array.isArray(day) ? day : [])
      .filter((b): b is BusyTime => !!b && typeof b === 'object' && BUSY_KINDS.some((k) => k.key === (b as BusyTime).kind) && time.test((b as BusyTime).from) && time.test((b as BusyTime).to) && (b as BusyTime).to > (b as BusyTime).from)
      .map((b) => ({ kind: b.kind, from: b.from, to: b.to }))
  );
}

/** The same busy time on several days, grouped for the summary ("Work · Mon–Fri · 8:30–4:00"). */
export function weekGroups(week: BusyTime[][]): { kind: BusyKind; from: string; to: string; days: number[] }[] {
  const out = new Map<string, { kind: BusyKind; from: string; to: string; days: number[] }>();
  week.forEach((list, d) => {
    for (const b of list) {
      const key = `${b.kind}|${b.from}|${b.to}`;
      const g = out.get(key) ?? { ...b, days: [] };
      g.days.push(d);
      out.set(key, g);
    }
  });
  return Array.from(out.values());
}

/** A first week from the quick answer (home from 5 pm → work until 5 on weekdays), to adjust. */
/** Home by mid-afternoon: there is time for a pot to simmer before maghrib. */
export function cooksFromAfternoon(s: Pick<RamadanSettings, 'homeFrom'>): boolean {
  return s.homeFrom === 'allday' || s.homeFrom === 'noon' || s.homeFrom === 'three';
}

export function startingWeek(s: Pick<RamadanSettings, 'homeFrom'>): BusyTime[][] {
  const home = HOME_START[s.homeFrom];
  const until = home === null ? null : `${String(Math.floor(home / 60)).padStart(2, '0')}:${String(home % 60).padStart(2, '0')}`;
  return WEEK_DAYS.map((_, d) => (until && d >= 1 && d <= 5 ? [{ kind: 'work' as BusyKind, from: '08:30', to: until }] : []));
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
    home_from: s.homeFrom,
    evenings: s.evenings,
    freezer: s.freezer,
    last_ten: s.lastTen,
    week: s.week,
    swaps: s.swaps,
    day_eaters: s.dayEaters,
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
  house: ['M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8', 'M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'],
  briefcase: ['M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16', 'M4 6h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z'],
  snowflake: [
    'm10 20-1.25-2.5L6 18',
    'M10 4 8.75 6.5 6 6',
    'm14 20 1.25-2.5L18 18',
    'm14 4 1.25 2.5L18 6',
    'm17 21-3-6h-4',
    'm17 3-3 6 1.5 3',
    'M2 12h6.5L10 9',
    'm20 10-1.5 2 1.5 2',
    'M22 12h-6.5L14 15',
    'm4 10 1.5 2L4 14',
    'm7 21 3-6-1.5-3',
    'm7 3 3 6h4',
  ],
  star: [
    'M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z',
  ],
  dome: ['M5 21v-9a7 7 0 0 1 14 0v9', 'M3 21h18', 'M12 5V2', 'M10 21v-4a2 2 0 0 1 4 0v4'],
  backpack: ['M4 10a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z', 'M8 10h8', 'M8 18h8', 'M8 22v-6a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v6', 'M9 6V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2'],
  shuffle: ['m18 14 4 4-4 4', 'm18 2 4 4-4 4', 'M2 18h1.973a4 4 0 0 0 3.3-1.7l5.454-7.6a4 4 0 0 1 3.3-1.7H22', 'M2 6h1.972a4 4 0 0 1 3.452 1.97', 'M22 18h-6.041a4 4 0 0 1-3.3-1.8l-.359-.45'],
  shield: ['M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z'],
  nut: [
    'M12 4V2',
    'M5 10v4a7.004 7.004 0 0 0 5.277 6.787c.412.104.802.292 1.102.592L12 22l.621-.621c.3-.3.69-.488 1.102-.592A7.003 7.003 0 0 0 19 14v-4',
    'M12 4C8 4 4.5 6 4 8c-.243.97-.919 1.952-2 3 1.31-.082 1.972-.29 3-1 .54.92.982 1.356 2 2 1.452-.647 1.954-1.098 2.5-2 .595.995 1.151 1.427 2.5 2 1.31-.621 1.862-1.058 2.5-2 .629.977 1.162 1.423 2.5 2 1.209-.548 1.68-.967 2-2 1.032.916 1.683 1.157 3 1-1.297-1.036-1.758-2.03-2-3-.5-2-4-4-8-4Z',
  ],
  fish: [
    'M6.5 12c.94-3.46 4.94-6 8.5-6 3.56 0 6.06 2.54 7 6-.94 3.47-3.44 6-7 6s-7.56-2.53-8.5-6Z',
    'M18 12v.5',
    'M16 17.93a9.77 9.77 0 0 1 0-11.86',
    'M7 10.67C7 8 5.58 5.97 2.73 5.5c-1 1.5-1 5 .23 6.5-1.24 1.5-1.24 5-.23 6.5C5.58 18.03 7 16 7 13.33',
    'M10.46 7.26C10.2 5.88 9.17 4.24 8 3h5.8a2 2 0 0 1 1.98 1.67l.23 1.4',
    'm16.01 17.93-.23 1.4A2 2 0 0 1 13.8 21H9.5a5.96 5.96 0 0 0 1.49-3.98',
  ],
  wheat: [
    'M2 22 16 8',
    'M3.47 12.53 5 11l1.53 1.53a3.5 3.5 0 0 1 0 4.94L5 19l-1.53-1.53a3.5 3.5 0 0 1 0-4.94Z',
    'M7.47 8.53 9 7l1.53 1.53a3.5 3.5 0 0 1 0 4.94L9 15l-1.53-1.53a3.5 3.5 0 0 1 0-4.94Z',
    'M11.47 4.53 13 3l1.53 1.53a3.5 3.5 0 0 1 0 4.94L13 11l-1.53-1.53a3.5 3.5 0 0 1 0-4.94Z',
    'M20 2h2v2a4 4 0 0 1-4 4h-2V6a4 4 0 0 1 4-4Z',
  ],
  shell: ['M14 11a2 2 0 1 1-4 0 4 4 0 0 1 8 0 6 6 0 0 1-12 0 8 8 0 0 1 16 0 10 10 0 1 1-20 0 11.93 11.93 0 0 1 2.42-7.22 2 2 0 1 1 3.16 2.44'],
  bean: ['M10.165 6.598C9.954 7.478 9.64 8.36 9 9c-.64.64-1.521.954-2.402 1.165A6 6 0 0 0 8 22c7.732 0 14-6.268 14-14a6 6 0 0 0-11.835-1.402Z', 'M5.341 10.62a4 4 0 1 0 5.279-5.28'],
  receipt: ['M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z', 'M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8', 'M12 17.5v-11'],
  pencil: ['M21.17 6.81a1 1 0 0 0-3.99-3.99L3.84 16.17a2 2 0 0 0-.5.83l-1.32 4.35a.5.5 0 0 0 .62.62l4.35-1.32a2 2 0 0 0 .83-.5z'],
} as const;
export type SetupIcon = keyof typeof SETUP_ICONS;

export const COOK_TIMES: {
  key: CookTime;
  label: string;
  sub: string;
  icon: SetupIcon;
}[] = [
  {
    key: 'afternoon',
    label: 'Before maghrib',
    sub: 'Cook iftar the same afternoon',
    icon: 'sun',
  },
  {
    key: 'night',
    label: 'The night before',
    sub: 'After iftar, for the next day',
    icon: 'moon',
  },
  {
    key: 'suhoor',
    label: 'Fresh at suhoor',
    sub: 'Quick dishes before fajr',
    icon: 'alarm',
  },
  {
    key: 'weekend',
    label: 'Weekend batch',
    sub: 'Soups and freezer dishes',
    icon: 'calendar',
  },
];

export const RAMADAN_HEALTH: {
  key: RamadanHealth;
  label: string;
  icon: SetupIcon;
}[] = [
  { key: 'diabetes', label: 'Diabetes', icon: 'drop' },
  { key: 'blood-pressure', label: 'High blood pressure', icon: 'heart' },
  { key: 'pregnant', label: 'Pregnant or breastfeeding', icon: 'bottle' },
];

/** An icon for each allergy (keys as in ALLERGY_CHOICES) and for the main ways of eating. */
export const ALLERGY_ICON: Record<string, SetupIcon> = {
  'Tree Nuts': 'nut',
  Peanuts: 'bean',
  Milk: 'bottle',
  Eggs: 'egg',
  Gluten: 'wheat',
  Sesame: 'bean',
  Fish: 'fish',
  Shellfish: 'shell',
  Soy: 'bean',
  Mustard: 'drop',
};
export const RAMADAN_DIETS: { key: string; label: string; icon: SetupIcon }[] = [
  { key: 'Vegetarian', label: 'Vegetarian', icon: 'leaf' },
  { key: 'Pescatarian', label: 'Fish but no meat', icon: 'fish' },
  { key: 'Vegan', label: 'Vegan', icon: 'leaf' },
  { key: 'Gluten-free', label: 'Gluten-free', icon: 'wheat' },
  { key: 'Dairy-free', label: 'Dairy-free', icon: 'bottle' },
];

/** Allergies and diets as the family profile holds them; answered once a profile exists. */
export type FamilySafety = {
  allergies: string[];
  diets: string[];
  answered: boolean;
};

export const HOME_FROM: { key: HomeFrom; label: string; icon: SetupIcon }[] = [
  { key: 'allday', label: 'All day', icon: 'house' },
  { key: 'noon', label: 'From noon', icon: 'sun' },
  { key: 'three', label: 'From 3 pm', icon: 'alarm' },
  { key: 'five', label: 'From 5 pm', icon: 'briefcase' },
  { key: 'maghrib', label: 'Just before maghrib', icon: 'moon' },
  { key: 'shifts', label: 'It changes (shifts)', icon: 'shuffle' },
];

export const EVENINGS: { key: Evening; label: string; icon: SetupIcon }[] = [
  { key: 'taraweeh-mosque', label: 'Taraweeh at the mosque', icon: 'dome' },
  { key: 'taraweeh-home', label: 'Taraweeh at home', icon: 'house' },
  { key: 'quran', label: 'Quran or a class', icon: 'book' },
  { key: 'children', label: "Children's activities", icon: 'backpack' },
  { key: 'visits', label: 'Family visits', icon: 'cup' },
  { key: 'work', label: 'Work', icon: 'briefcase' },
];

export const FREEZERS: {
  key: Freezer;
  label: string;
  sub: string;
  icon: SetupIcon;
}[] = [
  {
    key: 'none',
    label: 'No freezer space',
    sub: 'Everything cooked fresh',
    icon: 'check',
  },
  {
    key: 'small',
    label: 'A small freezer drawer',
    sub: 'Soups made ahead',
    icon: 'snowflake',
  },
  {
    key: 'full',
    label: 'A full freezer',
    sub: 'Soups and mains made ahead',
    icon: 'snowflake',
  },
];

const HOME_START: Record<HomeFrom, number | null> = {
  allday: null,
  noon: 12 * 60 + 30,
  three: 15 * 60,
  five: 17 * 60,
  maghrib: null,
  shifts: 17 * 60,
};
const hhmm = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};
const isWeekend = (date: string) => [0, 6].includes(new Date(`${date}T12:00:00`).getDay());

/**
 * Hands-on minutes each day really has before iftar: the family's kitchen time, but no
 * more than from getting home to maghrib on weekdays, and 30 minutes on the last ten
 * nights when they chose them lighter. (Home just before maghrib: cooked the night before.)
 */
export function ramadanDayMinutes(s: RamadanSettings, dates: string[], maghribOf: (date: string) => string | null | undefined): Record<string, number> {
  const out: Record<string, number> = {};
  dates.forEach((date, i) => {
    let m = s.kitchenMinutes;
    const mg = maghribOf(date);
    // Too little time between home and maghrib: that day's iftar is cooked the evening before.
    if (!cooksEveningBefore(s, date, mg)) {
      const start = homeStartOn(s, date, mg);
      if (start !== null && mg) m = Math.min(m, hhmm(mg) - start - 10);
    }
    if (s.lastTen && i >= 20) m = Math.min(m, 40);
    out[date] = Math.max(20, m);
  });
  return out;
}

/** The busy times of a date, in minutes of the day (null when the family didn't enter a week). */
export function busyOn(s: Pick<RamadanSettings, 'week'>, date: string): { from: number; to: number; kind: BusyKind }[] | null {
  if (!s.week) return null;
  return (s.week[new Date(`${date}T12:00:00`).getDay()] ?? []).map((b) => ({ from: hhmm(b.from), to: hhmm(b.to), kind: b.kind })).filter((b) => b.to > b.from);
}

/**
 * When the cook is free to start iftar on a date: after the last busy time that starts
 * before maghrib (null: free all afternoon). From the week when entered, otherwise from
 * the quick answer on weekdays.
 */
function homeStartOn(s: RamadanSettings, date: string, maghrib: string | null | undefined): number | null {
  const busy = busyOn(s, date);
  if (!busy) return isWeekend(date) ? null : HOME_START[s.homeFrom];
  const mg = maghrib ? hhmm(maghrib) : 18 * 60;
  const before = busy.filter((b) => b.from < mg - 10);
  return before.length ? Math.max(...before.map((b) => b.to)) : null;
}

/** Iftar of this date is cooked the evening before: the family chose it, or is home too close to maghrib. */
export function cooksEveningBefore(s: RamadanSettings, date: string, maghrib: string | null | undefined): boolean {
  if (s.cookTimes.includes('night') && !s.cookTimes.includes('afternoon')) return true;
  if (!s.week && s.homeFrom === 'maghrib') return true;
  const start = homeStartOn(s, date, maghrib);
  return start !== null && !!maghrib && hhmm(maghrib) - start - 10 < 35;
}

/** The last ten nights' dates, when the family wants them lighter and has a freezer. */
export function ramadanFreezerDays(s: RamadanSettings, dates: string[]): Set<string> {
  return new Set(s.lastTen && s.freezer !== 'none' ? dates.slice(20) : []);
}

/** Saturdays before the last ten nights, and how many freezer mains they can make. */
export function ramadanFreezerMains(s: RamadanSettings, dates: string[]): number {
  const saturdays = dates.slice(0, 20).filter((d) => new Date(`${d}T12:00:00`).getDay() === 6).length;
  return Math.max(1, saturdays * (s.freezer === 'full' ? 2 : 1));
}

/**
 * Weekend cooking for the last ten nights: their freezer mains, cooked and frozen on the
 * Saturdays before (two each with a full freezer, one with a drawer).
 */
export function freezerBatches(plan: RamadanDay[], s: RamadanSettings): Map<string, { r: NonNullable<RamadanDay['main']>; nights: number }[]> {
  const out = new Map<string, { r: NonNullable<RamadanDay['main']>; nights: number }[]>();
  if (!s.lastTen || s.freezer === 'none') return out;
  const count = new Map<string, { r: NonNullable<RamadanDay['main']>; nights: number }>();
  for (const d of plan)
    if (d.frozen && d.main)
      count.set(d.main.id, {
        r: d.main,
        nights: (count.get(d.main.id)?.nights ?? 0) + 1,
      });
  const mains = Array.from(count.values());
  const saturdays = plan
    .filter((d, i) => i < 20 && new Date(`${d.date}T12:00:00`).getDay() === 6)
    .map((d) => d.date)
    .reverse();
  const each = s.freezer === 'full' ? 2 : 1;
  for (const date of saturdays) {
    const batch = mains.splice(0, each);
    if (batch.length) out.set(date, batch);
  }
  return out;
}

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
/** Rounded up to the quarter hour: an evening job never starts before its time. */
const quarterUp = (d: Date) => new Date(Math.ceil(d.getTime() / 900_000) * 900_000);
export const START: Record<IftarCourse, string> = {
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
 * day. In the evening (from 1½ hours after maghrib): tomorrow's short steps that keep
 * overnight (chopping, soaking, marinating, about 20 minutes, taken off tomorrow's time)
 * and suhoor if it isn't made fresh before fajr.
 */
/** Reminder the evening before a dish with a long soak, marinade or chill. Never left out on a tired day. */
export const START_AHEAD = 'Start tonight: tomorrow’s soak, marinade or chill';

export function ramadanJobs(
  day: RamadanDay,
  times: { maghrib: string; fajrTomorrow?: string | null },
  stages: Map<string, StoredStage[] | null>,
  s: RamadanSettings,
  lang: string,
  opts: {
    tomorrow?: RamadanDay | null;
    tomorrowMaghrib?: string | null;
    weekAhead?: RamadanDay[];
    makeAhead?: Set<string>;
    freezeMains?: { r: NonNullable<RamadanDay['main']>; nights: number }[];
  } = {}
): RamadanJob[] {
  const jobs: RamadanJob[] = [];
  const portions = ramadanPortions(s);
  const label = (st: StoredStage) => (lang === 'fr' ? st.fr : lang === 'ar' ? st.ar : st.en) || st.en;
  const maghrib = fromStamp(`${day.date}T${times.maghrib}`);

  type Dish = {
    c: IftarCourse;
    r: NonNullable<RamadanDay[IftarCourse]>;
    active: number;
    ready: number;
  };
  const dishesOf = (d: RamadanDay, prepped?: Map<string, number>): Dish[] =>
    s.courses
      .filter((c) => d[c] && !d.again[c] && !(c === 'main' && d.frozen))
      .map((c) => {
        const batches = TWO_DAY_SLOTS.includes(c) ? 2 : 1;
        const r = d[c]!;
        // Short steps done the evening before (chopping, soaking, marinating) come off today's time.
        const active = Math.max(5, courseMinutes(c, r, portions, batches) - (prepped?.get(r.id) ?? 0));
        return {
          c,
          r,
          active,
          ready: Math.max(readyMinutes(r, portions, batches) - (prepped?.get(r.id) ?? 0), active),
        };
      });

  // The steps of a day's dishes that keep overnight in the fridge (chopping, soaking,
  // marinating, a sauce), done the evening before. Always the short ones (about 20 minutes);
  // more when the day's dishes don't fit the family's time, up to 45 minutes, so a tajine
  // still fits in one hour on the day.
  const shortEvening = s.evenings.includes('work') || s.evenings.includes('visits');
  const budgetOf = (d: RamadanDay, mg: string) => {
    const m = ramadanDayMinutes(s, [d.date], () => mg)[d.date] ?? s.kitchenMinutes;
    return s.lastTen && d.day > 20 ? Math.min(m, 40) : m;
  };
  const eveningPrep = (d: RamadanDay, mg: string) => {
    const dishes = dishesOf(d);
    const over = dishes.reduce((a, x) => a + x.active, 0) - budgetOf(d, mg);
    const cap = Math.min(EVENING_PREP_MAX, Math.max(20, over));
    const out: { x: Dish; steps: StoredStage[]; minutes: number }[] = [];
    let total = 0;
    // The longest dishes first: they gain the most from being started the evening before.
    for (const x of [...dishes].sort((a, b) => b.active - a.active)) {
      const all = stages.get(x.r.id) ?? [];
      const whole = all.reduce((a, st) => a + st.minutes, 0);
      if (!whole) continue;
      const steps: StoredStage[] = [];
      let minutes = 0;
      // A step's share of the dish's hands-on time (its minutes include simmering and resting).
      for (const st of all.filter((st) => st.aheadHours >= 12).sort((a, b) => a.minutes - b.minutes)) {
        // At least 5 minutes stay for the day itself (warming, serving).
        const saved = Math.min(Math.max(1, Math.round((x.active * st.minutes) / whole)), x.active - minutes - 5);
        if (saved < 1 || total + minutes + saved > cap) continue;
        steps.push(st);
        minutes += saved;
      }
      if (steps.length) {
        out.push({ x, steps, minutes });
        total += minutes;
      }
    }
    return out;
  };
  const preppedFor = (d: RamadanDay, mg: string) => new Map(eveningPrep(d, mg).map((p) => [p.x.r.id, p.minutes]));

  // Iftar, backwards from 5 minutes before maghrib: hot dishes last, longest first further back.
  const placeIftar = (dishes: Dish[], end: Date): RamadanJob[] => {
    const out: RamadanJob[] = [];
    let cursor = addMin(end, -5);
    const hot = dishes.filter((x) => HOT.includes(x.c)).sort((a, b) => a.ready - b.ready);
    const cold = dishes.filter((x) => !HOT.includes(x.c)).sort((a, b) => a.ready - b.ready);
    for (const x of [...hot, ...cold]) {
      const latest = addMin(end, -5 - x.ready);
      const start = quarter(new Date(Math.min(latest.getTime(), addMin(cursor, -x.active).getTime())));
      out.push({
        at: toStamp(start),
        kind: 'iftar',
        label: START[x.c],
        dishName: x.r.name,
        recipeId: x.r.id,
        minutes: x.active,
        readyIn: x.ready > x.active + 5 ? x.ready : undefined,
      });
      cursor = start;
    }
    return out;
  };

  // Home only at maghrib, or too late for the dishes to be ready (simmering included):
  // that iftar is cooked the evening before.
  const cookedBefore = (d: RamadanDay, mg: string) => {
    if (cooksEveningBefore(s, d.date, mg)) return true;
    const homeStart = homeStartOn(s, d.date, mg);
    if (homeStart === null) return false;
    const prep = d.day > 1 && !shortEvening ? preppedFor(d, mg) : undefined;
    return placeIftar(dishesOf(d, prep), fromStamp(`${d.date}T${mg}`)).some((j) => hhmm(j.at.slice(11)) < homeStart);
  };
  const nightBefore = cookedBefore(day, times.maghrib);
  const tomorrowBefore = opts.tomorrow ? cookedBefore(opts.tomorrow, opts.tomorrowMaghrib ?? times.maghrib) : false;
  // Last night's short prep (from day 2 on, unless evenings are taken by work or visits).
  const prepped = day.day > 1 && !shortEvening && !nightBefore ? preppedFor(day, times.maghrib) : undefined;
  // Warming and serving: before maghrib, but never before the cook is home (busy until close
  // to maghrib: just after it, once the fast is broken with dates).
  const homeToday = homeStartOn(s, day.date, times.maghrib);
  const warmAt = (before: number) => {
    const at = addMin(maghrib, -before);
    if (homeToday === null) return at;
    const home = fromStamp(`${day.date}T${String(Math.floor(homeToday / 60)).padStart(2, '0')}:${String(homeToday % 60).padStart(2, '0')}`);
    return home > at ? home : at;
  };
  if (!nightBefore) jobs.push(...placeIftar(dishesOf(day, prepped), maghrib));
  // Cooked last night: only warming before maghrib.
  else if (dishesOf(day).some((x) => HOT.includes(x.c))) jobs.push({ at: toStamp(warmAt(20)), kind: 'iftar', label: 'Warm iftar cooked last night', minutes: 10 });
  // Leftovers from yesterday's batch: nothing to cook, just to warm.
  for (const c of s.courses)
    if (day[c] && day.again[c])
      jobs.push({
        at: toStamp(warmAt(20)),
        kind: 'iftar',
        label: c === 'soup' ? "Warm yesterday's soup" : "Serve yesterday's dessert",
        dishName: day[c]!.name,
        recipeId: day[c]!.id,
        minutes: 5,
      });
  if (day.frozen && day.main && s.courses.includes('main'))
    jobs.push({
      at: toStamp(warmAt(30)),
      kind: 'iftar',
      label: 'Warm the main from the freezer',
      dishName: day.main.name,
      recipeId: day.main.id,
      minutes: 10,
    });
  jobs.push({
    at: toStamp(maghrib),
    kind: 'maghrib',
    label: 'Maghrib: break your fast',
    minutes: 0,
  });

  // This evening, one job after another, kept short: from 1½ hours after maghrib, or once
  // back from taraweeh at the mosque or a class.
  const busy = (s.evenings.includes('taraweeh-mosque') ? 90 : 0) + (s.evenings.includes('quran') ? 45 : 0);
  let evening = addMin(maghrib, Math.min(210, 90 + busy));
  // Out for work or visits: only what can't wait (tomorrow's suhoor, a dish to defrost).
  // Busy times entered for this evening (a class, the mosque): jobs go around them.
  const busyTonight = busyOn(s, day.date) ?? [];
  const clockOf = (d: Date) => d.getHours() * 60 + d.getMinutes() + (toStamp(d).slice(0, 10) > day.date ? 24 * 60 : 0);
  const tonight = (j: Omit<RamadanJob, 'at'>) => {
    evening = quarterUp(evening);
    for (let k = 0; k < 6; k++) {
      const start = clockOf(evening);
      const clash = busyTonight.find((b) => start < b.to && start + j.minutes > b.from);
      if (!clash) break;
      evening = quarterUp(addMin(evening, clash.to - start));
    }
    jobs.push({ ...j, at: toStamp(evening) });
    evening = addMin(evening, j.minutes + 10);
  };
  if (opts.tomorrow) {
    for (const x of dishesOf(opts.tomorrow))
      if (x.r.needs_ahead) tonight({ kind: 'ahead', label: START_AHEAD, dishName: x.r.name, recipeId: x.r.id, minutes: 10 });
    if (tomorrowBefore) {
      // "The night before": tomorrow's iftar cooked tonight, warmed at maghrib.
      for (const x of dishesOf(opts.tomorrow))
        tonight({
          kind: 'ahead',
          label: START[x.c],
          dishName: x.r.name,
          recipeId: x.r.id,
          minutes: x.active,
          readyIn: x.ready > x.active + 5 ? x.ready : undefined,
        });
    } else if (!shortEvening) {
      // Get tomorrow ready: the short steps that keep overnight in the fridge, so the
      // fasting day has less to do. Tomorrow's iftar jobs are shortened by the same minutes.
      const prep = eveningPrep(opts.tomorrow, opts.tomorrowMaghrib ?? times.maghrib);
      if (prep.length)
        tonight({
          kind: 'ahead',
          label: 'Check you have everything for tomorrow',
          minutes: 2,
        });
      for (const { x, steps, minutes } of prep)
        tonight({
          kind: 'ahead',
          label: steps.map(label).join(' · '),
          dishName: x.r.name,
          recipeId: x.r.id,
          minutes,
        });
    }
    if (opts.tomorrow.frozen && opts.tomorrow.main && s.courses.includes('main'))
      tonight({
        kind: 'ahead',
        label: "Move tomorrow's main from the freezer to the fridge",
        dishName: opts.tomorrow.main.name,
        recipeId: opts.tomorrow.main.id,
        minutes: 2,
      });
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
      jobs.push({
        at: toStamp(quarter(addMin(fajr, -30 - Math.max(minutes, minutesOf(r))))),
        kind: 'suhoor',
        label: 'Make suhoor',
        dishName: r.name,
        recipeId: r.id,
        minutes,
      });
      jobs.push({
        at: toStamp(fajr),
        kind: 'fajr',
        label: 'Fajr: suhoor ends',
        minutes: 0,
      });
    } else {
      tonight({
        kind: 'suhoor',
        label: 'Prepare suhoor for tomorrow',
        dishName: r.name,
        recipeId: r.id,
        minutes,
      });
    }
  }

  // Weekend batch, on Saturday late morning: the coming week's soups to freeze (with
  // freezer space), then mains for the last ten nights.
  let at = fromStamp(`${day.date}T11:00`);
  // Not during a busy time entered for Saturday morning: after it.
  const morning = (busyOn(s, day.date) ?? []).find((b) => b.from < 13 * 60 && b.to > 11 * 60);
  if (morning) at = quarterUp(fromStamp(`${day.date}T${String(Math.floor(morning.to / 60)).padStart(2, '0')}:${String(morning.to % 60).padStart(2, '0')}`));
  if (s.cookTimes.includes('weekend') && s.freezer !== 'none' && new Date(`${day.date}T12:00:00`).getDay() === 6 && opts.weekAhead?.length) {
    const soups = Array.from(new Map(opts.weekAhead.flatMap((d) => (d.soup && !d.again.soup ? [[d.soup.id, d.soup] as const] : []))).values()).slice(0, 2);
    for (const r of soups) {
      const minutes = courseMinutes('soup', r, portions, 2);
      jobs.push({
        at: toStamp(at),
        kind: 'batch',
        label: 'Batch-cook and freeze',
        dishName: r.name,
        recipeId: r.id,
        minutes,
        readyIn: readyMinutes(r, portions, 2),
      });
      at = quarter(addMin(at, minutes + 10));
    }
  }
  for (const { r, nights } of opts.freezeMains ?? []) {
    // Enough for each night it comes back, frozen in portions.
    const minutes = courseMinutes('main', r, portions, nights);
    jobs.push({
      at: toStamp(at),
      kind: 'batch',
      label: 'Cook and freeze for the last ten nights',
      dishName: r.name,
      recipeId: r.id,
      minutes,
      readyIn: readyMinutes(r, portions, nights),
    });
    at = quarter(addMin(at, minutes + 10));
  }
  return jobs.sort((a, b) => a.at.localeCompare(b.at));
}

const minutesOf = (r: { prep_time_minutes?: number | null; cook_time_minutes?: number | null }) => (r.prep_time_minutes ?? 0) + (r.cook_time_minutes ?? 0);
