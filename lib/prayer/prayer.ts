'use client';

import { useCallback, useEffect, useState } from 'react';

import { callEdgeFunction } from '@/lib/supabase/functions';
import { tr, getLang } from '@/lib/i18n';
import { countryFromLocale, countryFromTimeZone, normalizeCountry } from '@/features/groceries/partners';
import { ALADHAN_METHOD_ID, methodForCountry } from '@/features/prayer-times/method-by-country';

export interface PrayerTimings {
  Imsak: string;
  Fajr: string;
  Sunrise: string;
  Dhuhr: string;
  Asr: string;
  Maghrib: string;
  Isha: string;
  Midnight: string;
}

export interface PrayerDay {
  timings: PrayerTimings;
  gregorian: { date: string; weekday: string };
  hijri: {
    day: string;
    month: string;
    monthAr?: string | null;
    monthNumber?: number;
    year: string;
    weekday: string;
    holidays?: string[];
  };
  method?: string | null;
}

export type PrayerKey = 'Fajr' | 'Dhuhr' | 'Asr' | 'Maghrib' | 'Isha';

export const PRAYER_ORDER: { key: PrayerKey; label: string; arabic: string }[] = [
  { key: 'Fajr', label: 'Fajr', arabic: 'الفجر' },
  { key: 'Dhuhr', label: 'Dhuhr', arabic: 'الظهر' },
  { key: 'Asr', label: 'Asr', arabic: 'العصر' },
  { key: 'Maghrib', label: 'Maghrib', arabic: 'المغرب' },
  { key: 'Isha', label: 'Isha', arabic: 'العشاء' },
];

/** Calculation methods supported by the Aladhan API. */
export const CALCULATION_METHODS: { id: number; name: string; region: string }[] = [
  { id: 2, name: 'ISNA', region: 'North America' },
  { id: 15, name: 'Moonsighting Committee', region: 'Worldwide' },
  { id: 3, name: 'Muslim World League', region: 'Europe, Far East' },
  { id: 4, name: 'Umm al-Qura', region: 'Saudi Arabia' },
  { id: 5, name: 'Egyptian General Authority', region: 'Africa, Middle East' },
  { id: 1, name: 'University of Islamic Sciences, Karachi', region: 'South Asia' },
  { id: 8, name: 'Gulf Region', region: 'Gulf' },
  { id: 16, name: 'Dubai', region: 'UAE' },
  { id: 9, name: 'Kuwait', region: 'Kuwait' },
  { id: 10, name: 'Qatar', region: 'Qatar' },
  { id: 11, name: 'MUIS', region: 'Singapore' },
  { id: 17, name: 'JAKIM', region: 'Malaysia' },
  { id: 20, name: 'KEMENAG', region: 'Indonesia' },
  { id: 13, name: 'Diyanet', region: 'Turkey' },
  { id: 12, name: 'UOIF', region: 'France' },
  { id: 21, name: 'Morocco', region: 'Morocco' },
  { id: 19, name: 'Algeria', region: 'Algeria' },
  { id: 18, name: 'Tunisia', region: 'Tunisia' },
  { id: 23, name: 'Jordan', region: 'Jordan' },
  { id: 14, name: 'Spiritual Administration of Muslims', region: 'Russia' },
];

export interface PrayerSettings {
  method: number;
  /** False until the family picks a method: until then it follows their country (Morocco → Morocco's method). */
  methodChosen?: boolean;
  /** 0 = Shafi'i, Maliki, Hanbali (standard); 1 = Hanafi (later Asr) */
  school: 0 | 1;
}

const SETTINGS_KEY = 'firdam.prayer.settings';
const SETTINGS_EVENT = 'firdam-prayer-settings-changed';
export const DEFAULT_PRAYER_SETTINGS: PrayerSettings = { method: 2, school: 0 };

/** Where the family is: Cloudflare's country cookie, else the time zone, else the language. */
function browserCountry(): string | null {
  try {
    const m = document.cookie.match(/(?:^|; )firdam_country=([^;]*)/);
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return normalizeCountry(m ? decodeURIComponent(m[1]) : null) ?? countryFromTimeZone(tz) ?? countryFromLocale(navigator.language);
  } catch {
    return null;
  }
}

/** The method of the family's country (AlAdhan id). */
export function countryMethodId(): number {
  return ALADHAN_METHOD_ID[methodForCountry(browserCountry())];
}

/** The method picker's value: 'auto' while the family hasn't chosen. */
export function methodSelectValue(s: PrayerSettings): string {
  return s.methodChosen ? String(s.method) : 'auto';
}

/** Settings after picking in the method list ('auto' follows the country again). */
export function withMethodChoice(s: PrayerSettings, value: string): PrayerSettings {
  return value === 'auto'
    ? { ...s, method: countryMethodId(), methodChosen: false }
    : { ...s, method: Number(value), methodChosen: true };
}

/** "Automatic · Morocco" — the label of the 'auto' choice. */
export function autoMethodLabel(): string {
  const m = CALCULATION_METHODS.find((x) => x.id === countryMethodId());
  return m ? tr('Automatic · {0}', [tr(m.name)]) : tr('Automatic');
}

function readSettings(): PrayerSettings {
  let parsed: Partial<PrayerSettings> = {};
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (raw) parsed = JSON.parse(raw) as Partial<PrayerSettings>;
  } catch {
    // storage unavailable
  }
  const chosen = parsed.methodChosen === true && typeof parsed.method === 'number';
  return {
    method: chosen ? (parsed.method as number) : countryMethodId(),
    methodChosen: chosen,
    school: parsed.school === 1 ? 1 : 0,
  };
}

export function usePrayerSettings() {
  const [settings, setSettings] = useState<PrayerSettings>(DEFAULT_PRAYER_SETTINGS);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setSettings(readSettings());
    setReady(true);
    const sync = () => setSettings(readSettings());
    window.addEventListener(SETTINGS_EVENT, sync);
    return () => window.removeEventListener(SETTINGS_EVENT, sync);
  }, []);

  const update = useCallback((next: PrayerSettings) => {
    setSettings(next);
    try {
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event(SETTINGS_EVENT));
    } catch {
      // storage unavailable
    }
  }, []);

  return { settings, ready, update };
}

/** Local calendar date as DD-MM-YYYY (the format Aladhan expects). */
export function localDatePath(date: Date = new Date()): string {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  return `${dd}-${mm}-${date.getFullYear()}`;
}

export function fetchPrayerDay(
  lat: number,
  lng: number,
  settings: PrayerSettings,
  date: Date = new Date()
): Promise<PrayerDay> {
  return callEdgeFunction<PrayerDay>('prayer-times', {
    lat,
    lng,
    date: localDatePath(date),
    method: settings.method,
    school: settings.school,
  });
}

export async function fetchPrayerMonth(
  lat: number,
  lng: number,
  settings: PrayerSettings,
  period: { month: number; year: number } | { hijriMonth: number; hijriYear: number }
): Promise<PrayerDay[]> {
  const res = await callEdgeFunction<{ days: PrayerDay[] }>('prayer-times', {
    lat,
    lng,
    method: settings.method,
    school: settings.school,
    ...('month' in period
      ? { month: period.month, year: period.year }
      : { hijriMonth: period.hijriMonth, hijriYear: period.hijriYear }),
  });
  return res.days;
}

export function toMinutes(t: string): number {
  if (!t) return NaN;
  const [h, m] = t.split(':').map((n) => parseInt(n, 10));
  if (!Number.isFinite(h) || !Number.isFinite(m)) return NaN;
  return h * 60 + m;
}

export function timeOnDate(t: string, base: Date = new Date()): Date {
  const d = new Date(base);
  const mins = toMinutes(t);
  // Never produce an Invalid Date: fall back to the base date when the
  // time is missing or malformed.
  if (!Number.isFinite(mins)) return d;
  d.setHours(Math.floor(mins / 60), mins % 60, 0, 0);
  return d;
}

export function format12h(t: string): string {
  if (!t) return '—';
  const mins = toMinutes(t);
  if (!Number.isFinite(mins)) return '—';
  const h = Math.floor(mins / 60) % 24;
  const m = String(mins % 60).padStart(2, '0');
  const hh = h % 12 === 0 ? 12 : h % 12;
  // Each language writes the time its own way: 15:45 in French, 3:45 م in Arabic.
  const lang = getLang();
  if (lang === 'fr') return `${h}:${m}`;
  if (lang === 'ar') return `${hh}:${m} ${h >= 12 ? 'م' : 'ص'}`;
  return `${hh}:${m} ${h >= 12 ? 'PM' : 'AM'}`;
}

export interface CurrentPrayer {
  currentKey: PrayerKey | null;
  nextKey: PrayerKey;
  nextDate: Date;
  isNextTomorrow: boolean;
}

export function computeCurrentPrayer(timings: PrayerTimings, now: Date): CurrentPrayer {
  const nowMin = now.getHours() * 60 + now.getMinutes();
  // Skip prayers whose times are missing or malformed: treating them as
  // midnight corrupted the current/next computation (e.g. Fajr shown as
  // next in the late morning).
  const prayers = PRAYER_ORDER.map((p) => ({ key: p.key, min: toMinutes(timings[p.key]) })).filter((p) =>
    Number.isFinite(p.min)
  );

  let currentKey: PrayerKey | null = null;
  for (const p of prayers) if (nowMin >= p.min) currentKey = p.key;

  const upcoming = prayers.find((p) => p.min > nowMin);
  if (upcoming) {
    return {
      currentKey,
      nextKey: upcoming.key,
      nextDate: timeOnDate(timings[upcoming.key], now),
      isNextTomorrow: false,
    };
  }
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const fajrMin = toMinutes(timings.Fajr);
  return {
    // After Isha and before midnight, Isha is still current.
    currentKey: currentKey ?? (prayers.length > 0 ? 'Isha' : null),
    nextKey: 'Fajr',
    nextDate: Number.isFinite(fajrMin) ? timeOnDate(timings.Fajr, tomorrow) : tomorrow,
    isNextTomorrow: true,
  };
}

export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** "in 2h 15m" style. */
export function formatRelative(ms: number): string {
  const totalMin = Math.max(0, Math.round(ms / 60000));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return tr('in {0} min', [m]);
  return tr('in {0}h {1}m', [h, String(m).padStart(2, '0')]);
}

/** Parse Aladhan's DD-MM-YYYY into a local Date. */
export function parseGregorian(date: string): Date {
  const [dd, mm, yyyy] = date.split('-').map(Number);
  return new Date(yyyy, mm - 1, dd);
}

const HIJRI_MONTHS_AR = ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'];

/** The Hijri month as shown: Arabic names on the Arabic site, the usual transliteration in English and French. */
export function hijriMonthLabel(h: { month: string; monthAr?: string | null; monthNumber?: number }): string {
  if (getLang() !== 'ar') return h.month;
  return (h.monthNumber && HIJRI_MONTHS_AR[h.monthNumber - 1]) || h.monthAr || h.month;
}
