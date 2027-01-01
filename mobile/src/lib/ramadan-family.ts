import type { timesFor } from '@/lib/prayer';
import type { KitchenState } from '@/lib/kitchen-store';
import { householdAllergies, type RamadanShare } from '@/shared/ramadan-share';
import { cooksFromAfternoon, ramadanDayMinutes, ramadanFreezerDays, ramadanFreezerMains, ramadanPortions, type RamadanSettings } from '@/shared/ramadan-setup';

export const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

export type RamadanTimes = Map<string, ReturnType<typeof timesFor>['times'] | null>;

/** What the Ramadan plan needs to know about the family. The screen and the reminders use the same one, so both plan the same dishes. */
export function ramadanFamily(settings: RamadanSettings, prefs: KitchenState['prefs'], share: RamadanShare | null, dates: string[], timesByDate: RamadanTimes) {
  return {
      // Everyone in the household: the shared plan is safe for all of them.
      allergies: householdAllergies(prefs?.allergies ?? [], share),
      diets: prefs?.dietaryPreferences ?? [],
      cuisines: settings.cuisines,
      dislikes: prefs?.dislikes ?? [],
      health: settings.health,
      balancedSuhoor: settings.balancedSuhoor,
      budget: settings.kitchenMinutes,
      longSimmer: cooksFromAfternoon(settings),
      portions: ramadanPortions(settings),
      freshSuhoor: settings.cookTimes.includes('suhoor'),
      dayBudget: ramadanDayMinutes(settings, dates, (d) => {
        const t = timesByDate.get(d);
        return t ? hhmm(t.maghrib) : null;
      }),
      freezerDays: ramadanFreezerDays(settings, dates),
      freezerMains: ramadanFreezerMains(settings, dates),
      // Evenings free for a little prep: dishes count only what is left to do on the day.
      eveningPrep: !settings.evenings.includes('work') && !settings.evenings.includes('visits'),
  };
}
