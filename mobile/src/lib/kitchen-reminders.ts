import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { alertsAllowed } from './adhan-alerts';
import { tr } from '@/lib/i18n';
import type { DayItem } from '@/shared/day-plan';

const KIND = 'kitchen-plan';
const ON_KEY = 'firdam.notify.kitchenPlan';

/** Kitchen reminders are on unless the family turned them off. */
export async function getKitchenRemindersOn(): Promise<boolean> {
  return (await AsyncStorage.getItem(ON_KEY).catch(() => null)) !== 'off';
}

export async function setKitchenRemindersOn(on: boolean): Promise<void> {
  await AsyncStorage.setItem(ON_KEY, on ? 'on' : 'off').catch(() => {});
}

function minutesLabel(n: number): string {
  if (n < 60) return tr('{0} min', [n]);
  return tr('{0} h {1}', [Math.floor(n / 60), n % 60 ? String(n % 60).padStart(2, '0') : '']).trim();
}

/**
 * A reminder at the time of each kitchen job in today's plan ("Make the dough ·
 * Msemen · 15 min"). Replaces the earlier ones each time the plan is worked out,
 * so a changed plan never leaves an old reminder behind.
 */
/** A reminder outside the meal plan, e.g. a guest job: when, title, body. */
export type ExtraReminder = { when: Date; title: string; body: string };

export async function scheduleKitchenReminders(day: Date, items: DayItem[], titleOf: (i: DayItem) => string, extra: ExtraReminder[] = []): Promise<void> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync().catch(() => []);
  await Promise.all(
    scheduled
      .filter((n) => (n.content.data as { kind?: string } | undefined)?.kind === KIND)
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
  if (!(await alertsAllowed()) || !(await getKitchenRemindersOn())) return;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(KIND, { name: 'Kitchen plan', importance: Notifications.AndroidImportance.DEFAULT });
  }
  const now = Date.now();
  for (const i of items.filter((x) => x.kind === 'cook' || x.kind === 'ahead' || x.kind === 'tomorrow').slice(0, 20)) {
    const [h, m] = i.at.split(':').map(Number);
    const when = new Date(day);
    when.setHours(h, m, 0, 0);
    if (when.getTime() <= now + 60_000) continue;
    await Notifications.scheduleNotificationAsync({
      content: {
        title: titleOf(i),
        body: [tr(i.name ?? ''), i.minutes ? minutesLabel(i.minutes) : ''].filter(Boolean).join(' · '),
        data: { kind: KIND, url: '/today-plan' },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when, ...(Platform.OS === 'android' ? { channelId: KIND } : {}) },
    }).catch(() => {});
  }
  for (const x of extra.filter((e) => e.when.getTime() > now + 60_000).slice(0, 20)) {
    await Notifications.scheduleNotificationAsync({
      content: { title: x.title, body: x.body, data: { kind: KIND, url: '/today-plan' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: x.when, ...(Platform.OS === 'android' ? { channelId: KIND } : {}) },
    }).catch(() => {});
  }
}

/** Opens Today in the kitchen when a kitchen reminder is tapped. */
export function isKitchenReminderTap(response: Notifications.NotificationResponse | null): boolean {
  return (response?.notification.request.content.data as { kind?: string } | undefined)?.kind === KIND;
}
