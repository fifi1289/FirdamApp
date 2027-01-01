import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { alertsAllowed } from './adhan-alerts';
import { loadRecipes } from '@/lib/kitchen';
import { getKitchenState, refreshKitchen } from '@/lib/kitchen-store';
import { formatTime, loadPrayerSettings, timesFor } from '@/lib/prayer';
import { hhmm, ramadanFamily, type RamadanTimes } from '@/lib/ramadan-family';
import { supabase } from '@/lib/supabase';
import { locale, tr } from '@/lib/i18n';
import type { StoredStage } from '@/shared/day-plan';
import { familyPlan, loadRamadanFlags, ramadanDates, ramadanStartFor } from '@/shared/ramadan-plan';
import { freezerBatches, ramadanJobs, readRamadanSettings, type RamadanJob, type RamadanSettings } from '@/shared/ramadan-setup';
import { loadRamadanShare } from '@/shared/ramadan-share';

const KIND = 'ramadan-plan';
/** iPhones keep the 64 soonest alerts, shared with prayer alerts: a week of suhoor, three days of cooking. */
const SUHOOR_DAYS = 7;
const JOB_DAYS = 3;
const MAX_JOBS = 14;
/** How long before fajr the family is woken for suhoor. */
const WAKE_BEFORE_FAJR = 60;

type Alert = { when: Date; title: string; body: string };

const isoOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function fromStamp(at: string): Date {
  const [d, t] = at.split('T');
  const [y, m, day] = d!.split('-').map(Number);
  const [h, min] = t!.split(':').map(Number);
  return new Date(y!, m! - 1, day!, h!, min!);
}

async function replaceAlerts(alerts: Alert[]) {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync().catch(() => []);
  await Promise.all(
    scheduled
      .filter((n) => (n.content.data as { kind?: string } | undefined)?.kind === KIND)
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier).catch(() => {}))
  );
  if (!alerts.length || !(await alertsAllowed())) return;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(KIND, { name: 'Ramadan plan', importance: Notifications.AndroidImportance.HIGH, sound: 'default' });
  }
  const now = Date.now();
  for (const a of alerts.filter((x) => x.when.getTime() > now + 60_000)) {
    await Notifications.scheduleNotificationAsync({
      content: { title: a.title, body: a.body, sound: 'default', data: { kind: KIND, url: '/ramadan-meals' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: a.when, ...(Platform.OS === 'android' ? { channelId: KIND } : {}) },
    }).catch(() => {});
  }
}

async function loadSettings(): Promise<RamadanSettings | null> {
  const from = supabase.from as unknown as (t: string) => { select: (c: string) => { maybeSingle: () => Promise<{ data: Record<string, unknown> | null; error: { message: string } | null }> } };
  const { data, error } = await from.call(supabase, 'ramadan_settings').select('*').maybeSingle();
  // Offline: keep the reminders already set rather than dropping them.
  if (error) throw new Error(error.message);
  return readRamadanSettings(data);
}

let queue: Promise<void> = Promise.resolve();

/**
 * Sets the Ramadan reminders for the coming days without opening any screen: a
 * wake-up before fajr for suhoor, and the cooking jobs of the plan. Run when
 * the app comes to the front and when the plan changes.
 */
export function refreshRamadanReminders(given: { settings?: RamadanSettings } = {}): Promise<void> {
  // One at a time: two runs together would leave every reminder twice.
  queue = queue.catch(() => {}).then(() => schedule(given.settings));
  return queue;
}

async function schedule(given?: RamadanSettings): Promise<void> {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return replaceAlerts([]);
  const ramadan = ramadanStartFor();
  if (!ramadan) return;
  const dates = ramadanDates(ramadan.start);
  const today = isoOf(new Date());
  const last = isoOf(new Date(Date.now() + (SUHOOR_DAYS - 1) * 86_400_000));
  // Nothing to set until Ramadan is within a week.
  if (dates[0]! > last) return replaceAlerts([]);

  const [own, share] = await Promise.all([given ?? loadSettings(), loadRamadanShare(supabase).catch(() => null)]);
  const settings = own ?? (share?.shared ? share.settings : null);
  if (!settings || !settings.reminders || !(await alertsAllowed())) return replaceAlerts([]);

  const prayer = await loadPrayerSettings();
  const times: RamadanTimes = new Map(dates.map((iso) => [iso, prayer.place ? timesFor(prayer, prayer.place, new Date(`${iso}T12:00:00`)).times : null]));

  // Wake up for suhoor: needs only the prayer times, so it works before any dish is chosen.
  const alerts: Alert[] = [];
  for (const iso of dates.filter((d) => d >= today && d <= last)) {
    const fajr = times.get(iso)?.fajr;
    if (!fajr) continue;
    alerts.push({
      when: new Date(fajr.getTime() - WAKE_BEFORE_FAJR * 60_000),
      title: tr('Time for suhoor'),
      body: tr('Fajr is at {0}.', [formatTime(fajr)]),
    });
  }

  alerts.push(...(await cookingJobs(settings, share, dates, times, auth.user.id, ramadan.year).catch(() => [])));
  await replaceAlerts(alerts);
}

async function cookingJobs(
  settings: RamadanSettings,
  share: Awaited<ReturnType<typeof loadRamadanShare>>,
  dates: string[],
  times: RamadanTimes,
  userId: string,
  year: number
): Promise<Alert[]> {
  let k = getKitchenState();
  if (k.loading || !k.week) {
    await refreshKitchen().catch(() => {});
    k = getKitchenState();
  }
  const prefs = await supabase.from('meal_preferences').select('id').maybeSingle();
  // No plan until the family has answered about allergies.
  if (!prefs.data) return [];
  const [recipes, flags] = await Promise.all([loadRecipes(), loadRamadanFlags(supabase)]);
  const plan = familyPlan(recipes, flags, ramadanFamily(settings, k.prefs, share, dates, times), dates, `${share?.planUser ?? userId}:${year}`, settings.swaps, settings.courses);
  const today = isoOf(new Date());
  const start = Math.max(0, plan.findIndex((d) => d.date >= today));
  const days = plan.slice(start, start + JOB_DAYS);
  const ids = [...new Set(plan.slice(start, start + JOB_DAYS + 1).flatMap((d) => [d.suhoor, d.drink, d.soup, d.starter, d.main, d.dessert].map((r) => r?.id)).filter((x): x is string => !!x))];
  if (!ids.length) return [];
  const { data } = await (supabase.from as unknown as (t: string) => { select: (c: string) => { in: (k: string, v: string[]) => Promise<{ data: { recipe_id: string; stages: StoredStage[] | null }[] | null }> } })
    .call(supabase, 'recipe_stages')
    .select('recipe_id, stages')
    .in('recipe_id', ids);
  const stages = new Map(ids.map((id) => [id, data?.find((r) => r.recipe_id === id)?.stages ?? null]));
  const batches = freezerBatches(plan, settings);
  const at = (d: string, p: 'maghrib' | 'fajr', fallback: string) => {
    const t = times.get(d);
    return t ? hhmm(t[p]) : fallback;
  };
  const jobs: RamadanJob[] = days.flatMap((day) => {
    const i = plan.indexOf(day);
    const tomorrow = plan[i + 1] ?? null;
    return ramadanJobs(day, { maghrib: at(day.date, 'maghrib', '18:00'), fajrTomorrow: tomorrow ? at(tomorrow.date, 'fajr', '05:30') : '05:30' }, stages, settings, locale().slice(0, 2), {
      tomorrow,
      tomorrowMaghrib: tomorrow ? at(tomorrow.date, 'maghrib', '18:00') : '18:00',
      weekAhead: plan.slice(i + 1, i + 8),
      makeAhead: flags.makeAhead,
      freezeMains: batches.get(day.date),
    });
  });
  const now = Date.now();
  return jobs
    .filter((j) => j.kind !== 'maghrib' && j.kind !== 'fajr')
    .map((j) => ({
      when: fromStamp(j.at),
      title: tr(j.label),
      body: [j.dishName ? tr(j.dishName) : '', j.minutes ? tr('{0} min', [j.minutes]) : ''].filter(Boolean).join(' · '),
    }))
    .filter((a) => a.when.getTime() > now)
    .sort((a, b) => a.when.getTime() - b.when.getTime())
    .slice(0, MAX_JOBS);
}

/** Opens the Ramadan plan when one of its reminders is tapped. */
export function isRamadanReminderTap(response: Notifications.NotificationResponse | null): boolean {
  return (response?.notification.request.content.data as { kind?: string } | undefined)?.kind === KIND;
}
