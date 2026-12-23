import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { alertsAllowed, askForAlerts } from './adhan-alerts';
import { tr } from '@/lib/i18n';
import type { RamadanJob } from '@/shared/ramadan-setup';

const KIND = 'ramadan-plan';

/**
 * A reminder at the time of each of today's Ramadan jobs ("Prepare suhoor for
 * tomorrow · Shakshuka"). Replaces the earlier ones each time the day is worked
 * out, so a changed plan never leaves an old reminder behind.
 */
export async function scheduleRamadanReminders(jobs: RamadanJob[], on: boolean, ask = false): Promise<void> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync().catch(() => []);
  await Promise.all(
    scheduled
      .filter((n) => (n.content.data as { kind?: string } | undefined)?.kind === KIND)
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier).catch(() => {}))
  );
  if (!on) return;
  if (!(ask ? await askForAlerts() : await alertsAllowed())) return;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(KIND, { name: 'Ramadan plan', importance: Notifications.AndroidImportance.DEFAULT });
  }
  const now = Date.now();
  for (const j of jobs.slice(0, 20)) {
    const [d, t] = j.at.split('T');
    const [y, m, day] = d!.split('-').map(Number);
    const [h, min] = t!.split(':').map(Number);
    const when = new Date(y!, m! - 1, day!, h!, min!);
    if (when.getTime() <= now + 60_000) continue;
    await Notifications.scheduleNotificationAsync({
      content: {
        title: tr(j.label),
        body: [j.dishName ? tr(j.dishName) : '', j.minutes ? tr('{0} min', [j.minutes]) : ''].filter(Boolean).join(' · '),
        data: { kind: KIND, url: '/ramadan-meals' },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when, ...(Platform.OS === 'android' ? { channelId: KIND } : {}) },
    }).catch(() => {});
  }
}
