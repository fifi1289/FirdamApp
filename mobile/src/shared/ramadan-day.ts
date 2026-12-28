// GENERATED from features/ramadan/ramadan-day.ts by mobile/scripts/sync-shared.mjs — do not edit here.
import { fromStamp, toStamp } from './guests-core';
import { START, type RamadanJob, type RamadanSettings, type SetupIcon } from './ramadan-setup';

/**
 * "Our Ramadan day": the cooking jobs plus Quran, dhikr, Taraweeh and time with the
 * children, in time order. Only what matters now is shown; a tired day is lighter.
 * Shared by the website and the app (sync-shared.mjs).
 */
export type DayItem = {
  /** Stable for the day, to remember what is done. */
  id: string;
  /** Local "YYYY-MM-DDTHH:MM". */
  at: string;
  icon: SetupIcon;
  title: string;
  minutes: number;
  dishName?: string;
  recipeId?: string;
};

/**
 * Work a tired evening can leave out: cooking for the freezer and short prep steps.
 * Tomorrow's iftar cooked tonight (not home tomorrow) and defrosting can't wait.
 */
export function canWait(j: RamadanJob): boolean {
  if (j.kind === 'batch') return true;
  return j.kind === 'ahead' && !/freezer/.test(j.label) && !Object.values(START).includes(j.label);
}

const add = (stamp: string, minutes: number) => toStamp(new Date(fromStamp(stamp).getTime() + minutes * 60_000));

export function ramadanDayItems(
  jobs: RamadanJob[],
  day: { date: string; fajr: string; maghrib: string; isha?: string | null },
  s: Pick<RamadanSettings, 'children' | 'iftarChildren' | 'evenings'>,
  opts: { tired: boolean; notFasting: boolean }
): DayItem[] {
  const { tired, notFasting } = opts;
  const at = (time: string) => `${day.date}T${time}`;
  const items: DayItem[] = jobs
    // Maghrib and fajr are shown at the top, not as things to do.
    .filter((j) => j.kind !== 'maghrib' && j.kind !== 'fajr')
    .filter((j) => !tired || !canWait(j))
    .map((j) => ({
      id: `${j.kind}:${j.recipeId ?? ''}:${j.label}`,
      at: j.at,
      icon: j.kind === 'suhoor' ? 'egg' : j.kind === 'batch' ? 'calendar' : j.kind === 'ahead' ? 'moon' : 'utensils',
      title: j.label,
      minutes: j.minutes,
      dishName: j.dishName,
      recipeId: j.recipeId,
    }));

  items.push({
    id: 'quran',
    at: add(at(day.fajr), 15),
    icon: 'book',
    // No reason is asked, so both choices are offered.
    title: notFasting ? 'Listen to Quran or make dhikr' : 'Read some Quran',
    minutes: tired ? 5 : 15,
  });
  items.push({ id: 'dhikr', at: add(at(day.maghrib), -10), icon: 'heart', title: 'Dhikr and dua before iftar', minutes: tired ? 2 : 5 });
  if (s.children > 0 || s.iftarChildren > 0)
    items.push({ id: 'kids', at: add(at(day.maghrib), 45), icon: 'star', title: 'A moment with the children', minutes: tired ? 5 : 10 });
  const mosque = s.evenings.includes('taraweeh-mosque');
  // At home, Taraweeh comes after this evening's kitchen jobs, never in the middle of them.
  let taraweehAt = add(at(day.isha || add(at(day.maghrib), 75).slice(11)), 15);
  if (!mosque)
    for (const i of [...items].sort((x, y) => x.at.localeCompare(y.at)))
      if (i.at > at(day.maghrib) && i.id !== 'kids' && add(i.at, i.minutes) > taraweehAt) taraweehAt = add(i.at, i.minutes);
  items.push({
    id: 'taraweeh',
    at: taraweehAt,
    icon: mosque ? 'dome' : 'moon',
    title: tired || notFasting ? 'Taraweeh, only if you can' : mosque ? 'Taraweeh at the mosque' : 'Taraweeh',
    minutes: tired ? 20 : 60,
  });
  return items.sort((a, b) => a.at.localeCompare(b.at));
}

/** What to do now and after that: the first things not done and not long past. */
export function nowAndNext(items: DayItem[], done: Set<string>, now: string): DayItem[] {
  return items.filter((i) => !done.has(i.id) && add(i.at, Math.max(i.minutes, 30)) >= now).slice(0, 2);
}
