// GENERATED from features/kitchen-setup/day-plan.ts by mobile/scripts/sync-shared.mjs — do not edit here.
/**
 * Today's kitchen plan: when to do each part of each meal, around work,
 * rest, prayers and the times the person chose to cook.
 * Shared by the website and the app (copied by mobile/scripts/sync-shared.mjs).
 *
 * Nothing here invents a cooking step. A recipe is split only when its stages
 * (from recipe_stages, checked before use) say which part can be done ahead and
 * for how long; otherwise the whole recipe is one job at one time.
 */
import { DEFAULT_SLEEP, DEFAULT_WAKE, fromMinutes, toMinutes, type KitchenProfile } from './setup-core';

/** One part of a recipe. aheadHours 0 = do it just before eating. */
export type Stage = { label: string; minutes: number; aheadHours: number; restHours?: number };

export type PlanMeal = {
  id: string;
  type: string;
  name: string;
  image?: string | null;
  prepTime: number;
  cookTime: number;
  /** Can the whole dish be cooked ahead and kept (from the recipe's make-ahead check)? */
  makeAhead?: boolean | null;
  fridgeDays?: number | null;
  stages?: Stage[] | null;
};

/** Prayer times for the day as "HH:MM". */
export type DayPrayers = Partial<Record<'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha', string>>;

export type DayItem = {
  at: string;
  kind: 'cook' | 'ahead' | 'tomorrow' | 'rest' | 'prayer' | 'home';
  /** English key; screens translate it. */
  title: string;
  /** Recipe or prayer name, shown as is (recipe names are translated by the screens). */
  name?: string;
  minutes?: number;
  mealType?: string;
  mealId?: string;
  image?: string | null;
  /** The meal can't be ready on time from the time cooking can start: when it will be ready. */
  readyAt?: string;
  /** For 'ahead' and 'tomorrow': how long it keeps, in hours or days. */
  keeps?: { hours?: number; days?: number };
  /** For an activity ('home' kind): when it ends. */
  until?: string;
};

export type DayPlan = {
  items: DayItem[];
  /** Minutes of kitchen work before leaving, and from coming home to bedtime. */
  morningMinutes: number;
  eveningMinutes: number;
  rest?: { from: string; to: string };
  workDay: boolean;
};

const PRAYER_LABEL: Record<keyof DayPrayers, string> = { fajr: 'Fajr', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha' };
const ORDER = ['suhoor', 'breakfast', 'brunch', 'lunch', 'snack', 'iftar', 'dinner', 'dessert'];

/** When each meal is eaten, in minutes after midnight. */
function mealTimes(p: KitchenProfile, workDay: boolean, prayers: DayPrayers, ramadan: boolean) {
  const back = toMinutes(p.busy.back);
  const leave = toMinutes(p.busy.leave);
  const maghrib = prayers.maghrib ? toMinutes(prayers.maghrib) : 18 * 60 + 30;
  const fajr = prayers.fajr ? toMinutes(prayers.fajr) : 5 * 60;
  const wake = toMinutes(p.busy.wake || DEFAULT_WAKE);
  return {
    suhoor: fajr - 30,
    iftar: maghrib,
    breakfast: workDay ? Math.max(wake + 20, leave - 30) : Math.max(wake + 45, 8 * 60 + 30),
    brunch: Math.max(wake + 90, 11 * 60),
    lunch: 12 * 60 + 30,
    snack: workDay ? back + 15 : 16 * 60,
    dinner: ramadan ? maghrib : workDay ? Math.max(18 * 60 + 30, back + 90) : 18 * 60 + 30,
    dessert: (ramadan ? maghrib : 18 * 60 + 30) + 60,
  } as Record<string, number>;
}

function total(m: PlanMeal) {
  return Math.max(5, (m.prepTime || 0) + (m.cookTime || 0));
}

/** All the cooking a meal needs on the day itself, counting rests between parts. */
function chainMinutes(m: PlanMeal) {
  const stages = (m.stages ?? []).filter((s) => s.minutes > 0);
  if (!stages.length) return total(m);
  return stages.reduce((n, s) => n + s.minutes + (s.aheadHours > 0 ? Math.round((s.restHours ?? 0) * 60) : 0), 0);
}

/** The meal keeps in the fridge overnight, so it can be cooked the evening before. */
function keepsOvernight(m: PlanMeal) {
  return !!m.makeAhead && (m.fridgeDays ?? 0) >= 1;
}

/** Times nothing can be planned on this weekday: before waking up and during other activities. */
function blockedTimes(p: KitchenProfile, weekday: number) {
  const wake = toMinutes(p.busy.wake || DEFAULT_WAKE);
  const list: { from: number; to: number }[] = [{ from: 0, to: wake }];
  for (const a of p.busy.activities ?? []) {
    if (a.days.includes(weekday) && toMinutes(a.to) > toMinutes(a.from)) list.push({ from: toMinutes(a.from), to: toMinutes(a.to) });
  }
  return list;
}

export function planDay(input: {
  profile: KitchenProfile;
  /** 0 = Sunday … 6 = Saturday. */
  weekday: number;
  meals: PlanMeal[];
  /** Tomorrow's meals, so tonight can prepare what tomorrow has no time for. */
  tomorrowMeals?: PlanMeal[];
  tomorrowWeekday?: number;
  prayers?: DayPrayers;
  ramadan?: boolean;
}): DayPlan {
  const { profile: p, weekday, meals, prayers = {}, ramadan = false } = input;
  const slots = p.cookSlots;
  const workDay = p.busy.days.includes(weekday);
  const leave = toMinutes(p.busy.leave);
  const back = toMinutes(p.busy.back);
  const times = mealTimes(p, workDay, prayers, ramadan);
  const items: DayItem[] = [];
  let morning = 0;
  let evening = 0;
  let rest: DayPlan['rest'];
  const wake = toMinutes(p.busy.wake || DEFAULT_WAKE);
  const sleep = toMinutes(p.busy.sleep || DEFAULT_SLEEP);
  const blocked = blockedTimes(p, weekday);
  items.push({ at: fromMinutes(wake), kind: 'home', title: 'Wake up' });
  for (const a of p.busy.activities ?? []) {
    if (a.days.includes(weekday)) items.push({ at: a.from, kind: 'home', title: a.label, until: a.to });
  }

  // The first moment cooking can start after coming home.
  let homeFrom = workDay ? back : 9 * 60;
  if (workDay) {
    items.push({ at: fromMinutes(back), kind: 'home', title: slots.afterRest ? 'Home · rest, nothing to do' : 'Home from work' });
    if (slots.afterRest) {
      rest = { from: fromMinutes(back), to: fromMinutes(back + slots.restMinutes) };
      homeFrom = back + slots.restMinutes;
    }
  }
  const isha = prayers.isha ? toMinutes(prayers.isha) : 20 * 60;
  // In Ramadan the evening slot is after taraweeh, roughly an hour and a half after Isha.
  const eveningFrom = ramadan ? isha + 90 : Math.max(homeFrom, (times.dinner ?? 19 * 60) + 45);

  // Evening jobs follow one another from the start of the evening slot.
  let eveningCursor = eveningFrom;
  const atEvening = (minutes: number) => {
    const at = fromMinutes(eveningCursor);
    eveningCursor += minutes;
    return at;
  };

  // The index of each meal's last step in `items`, with when it is eaten, to say "ready at" after sequencing.
  const eatAtOf = new Map<number, number>();
  const sorted = [...meals].sort((a, b) => ORDER.indexOf(a.type) - ORDER.indexOf(b.type));
  for (const m of sorted) {
    const eatAt = times[m.type] ?? 18 * 60 + 30;
    const stages = (m.stages ?? []).filter((s) => s.minutes > 0);
    const ahead = stages.filter((s) => s.aheadHours > 0);
    const last = stages.length ? stages.filter((s) => s.aheadHours === 0).reduce((n, s) => n + s.minutes, 0) : total(m);
    const lastMinutes = Math.max(5, last);

    // Too long to cook after waking up: it was cooked last night (the plan for yesterday says so).
    if (m.type !== 'suhoor' && eatAt - chainMinutes(m) < wake && keepsOvernight(m)) {
      items.push({ at: fromMinutes(Math.max(wake, eatAt - 10)), kind: 'cook', title: 'Warm up', name: m.name, minutes: 10, mealType: m.type, mealId: m.id, image: m.image });
      continue;
    }
    // Meals eaten while out (lunch on a work day) are made the evening before or in the morning.
    const eatenWhileOut = workDay && eatAt > leave && eatAt < back;
    let startAt = eatAt - lastMinutes;

    if (m.type === 'suhoor') {
      // This morning's suhoor was made last night when the evening slot is chosen: only warm it up.
      if (slots.evening) {
        items.push({ at: fromMinutes(eatAt - 10), kind: 'cook', title: 'Warm up for suhoor', name: m.name, minutes: 10, mealType: m.type, mealId: m.id, image: m.image });
        continue;
      }
    } else if (eatenWhileOut) {
      startAt = slots.evening || !slots.morning ? -1 : leave - Math.min(total(m), slots.morningMinutes) - 5;
      if (startAt >= 0) {
        items.push({ at: fromMinutes(startAt), kind: 'cook', title: 'Pack for lunch', name: m.name, minutes: total(m), mealType: m.type, mealId: m.id, image: m.image });
        morning += total(m);
      }
      continue; // otherwise it is prepared the evening before (shown as a "tomorrow" job yesterday)
    } else if (workDay && startAt < homeFrom && eatAt > homeFrom) {
      // Not enough time after work: start as soon as possible and say when it will be ready.
      startAt = homeFrom;
    } else if (workDay && eatAt <= leave) {
      startAt = Math.max(leave - 60, eatAt - lastMinutes);
    }

    // Parts that can be done ahead go in the morning slot (if they fit and keep until the meal).
    // The others are done just before the last step, in recipe order, counted back from it.
    const sameSession: Stage[] = [];
    for (const s of ahead) {
      const hoursUntil = (startAt - (leave - s.minutes)) / 60;
      if (workDay && slots.morning && s.minutes <= slots.morningMinutes && hoursUntil <= s.aheadHours && startAt > leave) {
        items.push({ at: fromMinutes(leave - s.minutes - 5), kind: 'ahead', title: s.label, name: m.name, minutes: s.minutes, mealType: m.type, mealId: m.id, image: m.image, keeps: { hours: s.aheadHours } });
        morning += s.minutes;
      } else sameSession.push(s);
    }
    let chainStart = startAt - sameSession.reduce((n, s) => n + s.minutes + Math.round((s.restHours ?? 0) * 60), 0);
    for (const s of sameSession) {
      items.push({ at: fromMinutes(Math.max(workDay && startAt > leave ? homeFrom : 0, chainStart)), kind: 'cook', title: s.label, name: m.name, minutes: s.minutes, mealType: m.type, mealId: m.id, image: m.image });
      chainStart += s.minutes + Math.round((s.restHours ?? 0) * 60);
      if (startAt > (workDay ? back : 0)) evening += s.minutes;
    }
    eatAtOf.set(items.length, eatAt);
    items.push({
      at: fromMinutes(startAt),
      kind: 'cook',
      title: ahead.length ? (sameSession.length ? 'Finish and serve' : 'Finish') : 'Cook',
      name: m.name,
      minutes: ahead.length ? lastMinutes : total(m),
      mealType: m.type,
      mealId: m.id,
      image: m.image,
    });
    if (startAt >= (workDay ? back : 0) && startAt >= 12 * 60) evening += ahead.length ? lastMinutes : total(m);
    else if (workDay && startAt < leave) morning += total(m);
  }

  // Tonight: get tomorrow ready when tomorrow is a work day and its meals won't fit after work.
  const tomorrowWork = input.tomorrowWeekday != null && p.busy.days.includes(input.tomorrowWeekday);
  // Tomorrow's meals that can't be cooked between waking up and eating: tonight, when they keep.
  const doneTonight = new Set<string>();
  if (input.tomorrowWeekday != null) {
    const tTimes = mealTimes(p, tomorrowWork, prayers, ramadan);
    for (const m of input.tomorrowMeals ?? []) {
      if (m.type === 'suhoor') continue;
      const eatAt = tTimes[m.type] ?? 18 * 60 + 30;
      if (eatAt - chainMinutes(m) < wake && keepsOvernight(m)) {
        const title = m.type === 'breakfast' ? 'Cook tomorrow’s breakfast now' : m.type === 'lunch' ? 'Make tomorrow’s lunch' : 'Cook it tonight for tomorrow';
        items.push({ at: atEvening(total(m)), kind: 'tomorrow', title, name: m.name, minutes: total(m), mealType: m.type, mealId: m.id, image: m.image, keeps: { days: m.fridgeDays ?? undefined } });
        evening += total(m);
        doneTonight.add(m.id);
      }
    }
  }
  if (slots.evening && tomorrowWork) {
    const tTimes = mealTimes(p, true, prayers, ramadan);
    const tHome = back + (slots.afterRest ? slots.restMinutes : 0);
    for (const m of input.tomorrowMeals ?? []) {
      if (m.type === 'suhoor' || doneTonight.has(m.id)) continue;
      const eatAt = tTimes[m.type] ?? 18 * 60 + 30;
      const eatenWhileOut = eatAt > leave && eatAt < back;
      const tooLong = eatAt - tHome < total(m) && eatAt > tHome;
      // Parts that need the night (overnight oats, a dough for breakfast) or don't fit in the morning: tonight.
      const aheadParts = (m.stages ?? []).filter((x) => x.aheadHours >= 8 && x.minutes > 0);
      const needsNight = aheadParts.some((x) => (x.restHours ?? 0) >= 4) || (eatAt <= leave && aheadParts.length > 0);
      if (needsNight) {
        for (const x of aheadParts) {
          items.push({ at: atEvening(x.minutes), kind: 'tomorrow', title: x.label, name: m.name, minutes: x.minutes, mealType: m.type, mealId: m.id, image: m.image, keeps: { hours: x.aheadHours } });
          evening += x.minutes;
        }
        continue;
      }
      if ((eatenWhileOut || tooLong) && m.makeAhead && (m.fridgeDays ?? 0) >= 1) {
        const title = eatenWhileOut ? 'Make tomorrow’s lunch' : m.type === 'iftar' ? 'Cook tomorrow’s iftar now' : 'Cook tomorrow’s dinner now';
        items.push({ at: atEvening(total(m)), kind: 'tomorrow', title, name: m.name, minutes: total(m), mealType: m.type, mealId: m.id, image: m.image, keeps: { days: m.fridgeDays ?? undefined } });
        evening += total(m);
      }
    }
  }

  // Tomorrow's suhoor is made tonight; parts that keep go in this morning's slot when they fit.
  const suhoor = (input.tomorrowMeals ?? []).find((m) => m.type === 'suhoor');
  if (suhoor && slots.evening) {
    const stages = (suhoor.stages ?? []).filter((s) => s.minutes > 0);
    let finish = stages.length ? stages.reduce((n, s) => n + s.minutes, 0) : total(suhoor);
    for (const s of stages.filter((x) => x.aheadHours > 0)) {
      const hoursBefore = (eveningFrom - (leave - s.minutes)) / 60;
      if (workDay && slots.morning && s.minutes <= slots.morningMinutes && hoursBefore <= s.aheadHours) {
        items.push({ at: fromMinutes(leave - s.minutes - 5), kind: 'ahead', title: s.label, name: suhoor.name, minutes: s.minutes, mealType: 'suhoor', mealId: suhoor.id, image: suhoor.image, keeps: { hours: s.aheadHours } });
        morning += s.minutes;
        finish -= s.minutes;
      }
    }
    finish = Math.max(5, finish);
    items.push({ at: atEvening(finish), kind: 'tomorrow', title: 'Make tomorrow’s suhoor', name: suhoor.name, minutes: finish, mealType: 'suhoor', mealId: suhoor.id, image: suhoor.image });
    evening += finish;
  }

  // One cook does one thing at a time: jobs keep their order (by time, then the order they were
  // added, which keeps each recipe's steps in order) and each starts when the one before ends.
  const lastSteps = new Set(eatAtOf.keys());
  const jobs = items
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => item.kind !== 'home' && item.kind !== 'prayer')
    .sort((a, b) => toMinutes(a.item.at) - toMinutes(b.item.at) || a.index - b.index);
  let cursor = 0;
  for (const { item, index } of jobs) {
    let start = Math.max(toMinutes(item.at), cursor);
    // Not while asleep or busy with another activity: wait until it ends.
    for (let moved = true; moved; ) {
      moved = false;
      for (const b of blocked) {
        if (start < b.to && start + (item.minutes ?? 0) > b.from) {
          start = b.to;
          moved = true;
        }
      }
    }
    item.at = fromMinutes(start);
    cursor = start + (item.minutes ?? 0);
    if (lastSteps.has(index)) {
      const eatAt = eatAtOf.get(index)!;
      item.readyAt = cursor > eatAt + 5 ? fromMinutes(cursor) : undefined;
    }
  }

  for (const [k, label] of Object.entries(PRAYER_LABEL) as [keyof DayPrayers, string][]) {
    const t = prayers[k];
    if (t) items.push({ at: t, kind: 'prayer', title: ramadan && k === 'maghrib' ? 'Maghrib · Iftar' : label });
  }

  // Early morning first; anything after midnight (none here) would wrap.
  items.sort((a, b) => toMinutes(a.at) - toMinutes(b.at) || (a.kind === 'prayer' ? -1 : 1));
  return { items, morningMinutes: morning, eveningMinutes: evening, rest, workDay };
}

/** A stage as stored in recipe_stages, with its label in three languages. */
export type StoredStage = { en: string; fr?: string; ar?: string; minutes: number; aheadHours: number; restHours?: number };

/**
 * A day's planned meals, ready for planDay: in Ramadan breakfast becomes suhoor
 * and dinner iftar (when the family plans them), and daytime meals are left out.
 * Recipe facts (make-ahead, fridge days, approved stages) are added when known.
 */
export function dayMeals(
  meals: { id: string; type: string; name: string; image?: string | null; prepTime: number; cookTime: number; needsAI?: string }[],
  opts: {
    ramadan: boolean;
    ramadanMeals: string[];
    lang: string;
    facts?: Record<string, { make_ahead?: boolean | null; fridge_days?: number | null }>;
    stages?: Record<string, StoredStage[]>;
  }
): PlanMeal[] {
  const out: PlanMeal[] = [];
  for (const m of meals) {
    if (m.needsAI) continue;
    let type = m.type;
    if (opts.ramadan) {
      if (type === 'breakfast' && opts.ramadanMeals.includes('suhoor')) type = 'suhoor';
      else if (type === 'dinner' && opts.ramadanMeals.includes('iftar')) type = 'iftar';
      else if (type === 'breakfast' || type === 'lunch' || type === 'snack') continue;
    }
    const f = opts.facts?.[m.id];
    const st = opts.stages?.[m.id];
    out.push({
      id: m.id,
      type,
      name: m.name,
      image: m.image,
      prepTime: m.prepTime,
      cookTime: m.cookTime,
      makeAhead: f?.make_ahead ?? null,
      fridgeDays: f?.fridge_days ?? null,
      stages: st?.length
        ? st.map((s) => ({ label: (opts.lang === 'fr' ? s.fr : opts.lang === 'ar' ? s.ar : s.en) || s.en, minutes: s.minutes, aheadHours: s.aheadHours, restHours: s.restHours ?? 0 }))
        : null,
    });
  }
  return out;
}
