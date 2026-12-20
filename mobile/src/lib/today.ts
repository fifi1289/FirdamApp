import { tr } from '@/lib/i18n';
import { formatDateISO, mealImage } from '@/lib/kitchen';
import { scheduleKitchenReminders, type ExtraReminder } from '@/lib/kitchen-reminders';
import { guestJobsOn } from '@/shared/guests-core';
import { getKitchenState, refreshKitchen } from '@/lib/kitchen-store';
import { loadPrayerSettings, timesFor } from '@/lib/prayer';
import { supabase } from '@/lib/supabase';
import { getLang } from '@/lib/i18n';
import { dayMeals, planDay, type DayItem, type StoredStage } from '@/shared/day-plan';
import { insideRamadan } from '@/shared/makeup-core';
import { fromRows } from '@/shared/setup-core';

const pad = (n: number) => String(n).padStart(2, '0');
const hhmm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

export function todayItemTitle(i: DayItem): string {
  return i.kind === 'ahead' || (i.kind === 'tomorrow' && i.keeps?.hours) ? i.title : tr(i.title);
}

/**
 * Works out today's kitchen plan without opening any screen, and sets the
 * reminders for it. Run when the app comes to the front, so reminders follow
 * the plan even on days the Today screen isn't opened.
 */
export async function refreshKitchenReminders(): Promise<void> {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return;
  let k = getKitchenState();
  if (k.loading || !k.week) {
    await refreshKitchen().catch(() => {});
    k = getKitchenState();
  }
  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  const dayOf = (date: string) => {
    for (const wk of [k.week, k.nextWeek]) {
      const d = wk?.plan.days.find((x) => x.date === date);
      if (d) return d.meals.map((m) => ({ ...m, image: mealImage(m) }));
    }
    return [];
  };
  const today = formatDateISO(now);
  const todayMeals = dayOf(today);
  const tomorrowMeals = dayOf(formatDateISO(tomorrow));
  // Guest jobs for today (shopping, cooking) get reminders too.
  const guests = await supabase.from('guest_events').select('event_date, adults, children, steps').gte('event_date', today).lte('event_date', formatDateISO(new Date(now.getTime() + 3 * 86_400_000)));
  const extra: ExtraReminder[] = guestJobsOn((guests.data ?? []) as never[], today)
    .filter((s) => s.kind !== 'arrive')
    .map((s) => {
      const [h, m] = s.at.slice(11).split(':').map(Number);
      const when = new Date(now);
      when.setHours(h, m, 0, 0);
      return {
        when,
        title: tr('For your guests'),
        body: s.kind === 'shop' ? (s.count ? tr('Shop: {0} things for {1} people', [s.count, s.people]) : tr('Check you have everything')) : `${s.label} · ${tr(s.dishName ?? '')}`,
      };
    });
  if (!todayMeals.length && !tomorrowMeals.length) {
    await scheduleKitchenReminders(now, [], todayItemTitle, extra);
    return;
  }
  const ids = [...new Set([...todayMeals, ...tomorrowMeals].map((m) => m.id).filter((id) => /^[0-9a-f-]{36}$/.test(id)))];
  const [kp, mp, f, s, settings] = await Promise.all([
    supabase.from('kitchen_profiles').select('*').maybeSingle(),
    supabase.from('meal_preferences').select('*').maybeSingle(),
    ids.length ? supabase.from('recipes').select('id, make_ahead, fridge_days').in('id', ids) : Promise.resolve({ data: [] }),
    ids.length ? supabase.from('recipe_stages').select('recipe_id, stages').in('recipe_id', ids) : Promise.resolve({ data: [] }),
    loadPrayerSettings(),
  ]);
  if (!kp.data) {
    await scheduleKitchenReminders(now, [], todayItemTitle, extra);
    return;
  }
  const profile = fromRows(kp.data as never, mp.data as never);
  const ramadan = insideRamadan(today);
  const opts = {
    ramadan,
    ramadanMeals: profile.ramadanMeals,
    lang: getLang(),
    facts: Object.fromEntries(((f.data ?? []) as { id: string; make_ahead: boolean | null; fridge_days: number | null }[]).map((r) => [r.id, r])),
    stages: Object.fromEntries(((s.data ?? []) as { recipe_id: string; stages: StoredStage[] }[]).map((r) => [r.recipe_id, r.stages])),
  };
  const t = settings.place ? timesFor(settings, settings.place, now).times : null;
  const plan = planDay({
    profile,
    weekday: now.getDay(),
    meals: dayMeals(todayMeals, opts),
    tomorrowMeals: dayMeals(tomorrowMeals, opts),
    tomorrowWeekday: tomorrow.getDay(),
    prayers: t ? { fajr: hhmm(t.fajr), dhuhr: hhmm(t.dhuhr), asr: hhmm(t.asr), maghrib: hhmm(t.maghrib), isha: hhmm(t.isha) } : {},
    ramadan,
  });
  await scheduleKitchenReminders(now, plan.items, todayItemTitle, extra);
}
