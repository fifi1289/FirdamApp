'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Check, Moon, Utensils } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { format12h } from '@/lib/prayer/prayer';
import { cn } from '@/lib/utils';
import { loadGender, oddNightTonight, ODD_NIGHT_PLAN, type Gender } from '@/features/ramadan/ramadan-family';
import { canWait, nowAndNext, ramadanDayItems, type DayItem } from '@/features/ramadan/ramadan-day';
import { SetupGlyph } from '@/features/ramadan/ramadan-setup-card';
import { dayPortions, someDays, type RamadanJob, type RamadanSettings } from '@/features/ramadan/ramadan-setup';
import type { DaytimeDay, DaytimeSlot } from '@/features/ramadan/ramadan-plan';
import { minutesOf, type RecipeRow } from '@/features/meals/plan-core';
import { tr, trn } from '@/lib/i18n';

/** Remembered on this device only, for the day. */
function read(key: string): string[] {
  try {
    return JSON.parse(window.localStorage.getItem(key) ?? '[]') as string[];
  } catch {
    return [];
  }
}
function write(key: string, value: string[]) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Not remembered: the day still works.
  }
}

export function RamadanDayCard({
  jobs,
  day,
  ramadanDay,
  ramadanYear,
  started,
  settings,
  portions,
  quickMain,
  daytime,
  leftover,
}: {
  jobs: RamadanJob[];
  day: { date: string; fajr: string; dhuhr?: string | null; asr?: string | null; maghrib: string; isha?: string | null };
  /** 1–30. */
  ramadanDay: number;
  ramadanYear: number;
  /** False before Ramadan: the day shown is a preview, and nothing is counted. */
  started: boolean;
  settings: RamadanSettings;
  portions: number;
  /** A quicker main dish for a tired day, when today's takes long. */
  quickMain: { name: string; minutes: number; use: () => void } | null;
  /** Breakfast and lunch ideas for today. */
  daytime?: DaytimeDay;
  /** Yesterday's main, to use up first for someone eating today. */
  leftover: RecipeRow | null;
}) {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [done, setDone] = useState<Set<string>>(new Set());
  const [tired, setTired] = useState(false);
  const [eating, setEating] = useState(false);
  const [notFasting, setNotFasting] = useState(false);
  const [gender, setGender] = useState<Gender>(null);
  const [saving, setSaving] = useState(false);
  const [all, setAll] = useState(false);
  const [clock, setClock] = useState<Date | null>(null);

  useEffect(() => {
    setClock(new Date());
    const id = setInterval(() => setClock(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const saved = read(`firdam.ramadan-day.${day.date}`);
    setDone(new Set(saved.filter((x) => x !== 'tired')));
    setTired(saved.includes('tired'));
    setEating(read(`firdam.ramadan-eating.${day.date}`).length > 0);
  }, [day.date]);

  const remember = (nextDone: Set<string>, nextTired: boolean) => {
    setDone(nextDone);
    setTired(nextTired);
    write(`firdam.ramadan-day.${day.date}`, [...Array.from(nextDone), ...(nextTired ? ['tired'] : [])]);
  };

  const loadFast = useCallback(async () => {
    if (!started) return;
    const { data } = await supabase.from('ramadan_days').select('fast_status').eq('hijri_year', ramadanYear).eq('day', ramadanDay).maybeSingle();
    setNotFasting(data?.fast_status === 'excused' || data?.fast_status === 'missed');
  }, [supabase, started, ramadanYear, ramadanDay]);

  useEffect(() => {
    loadFast();
  }, [loadFast]);

  useEffect(() => {
    loadGender(supabase).then(setGender);
  }, [supabase]);

  const countedKey = `firdam.ramadan-counted.${ramadanYear}.${ramadanDay}`;

  // Private to this person: the day in their tracker and one more (or one less) day to make up. No reason is stored.
  const toggleFasting = async () => {
    const next = !notFasting;
    setNotFasting(next);
    if (!started) return;
    setSaving(true);
    try {
      const mark = await supabase
        .from('ramadan_days')
        .upsert({ hijri_year: ramadanYear, day: ramadanDay, fast_status: next ? 'excused' : null, updated_at: new Date().toISOString() }, { onConflict: 'user_id,hijri_year,day' });
      if (mark.error) throw mark.error;
      // Only take back a day this button added, never one the person counted themselves.
      if (!next && !read(countedKey).length) return;
      const current = await supabase.from('fast_makeup').select('missed').eq('ramadan_year', ramadanYear).maybeSingle();
      if (current.error) throw current.error;
      const missed = Math.min(30, Math.max(0, (current.data?.missed ?? 0) + (next ? 1 : -1)));
      const count = await supabase
        .from('fast_makeup')
        .upsert({ ramadan_year: ramadanYear, missed, updated_at: new Date().toISOString() }, { onConflict: 'user_id,ramadan_year' });
      if (count.error) throw count.error;
      write(countedKey, next ? ['1'] : []);
    } catch {
      toast.error(tr('Could not save'), { description: tr('Check your connection and try again.') });
      loadFast();
    } finally {
      setSaving(false);
    }
  };

  const toggleEating = () => {
    write(`firdam.ramadan-eating.${day.date}`, eating ? [] : ['1']);
    setEating(!eating);
  };

  // Who eats during the day today: those eating all Ramadan, someone today, or you.
  const eaters = settings.dayEaters;
  const meals: DaytimeSlot[] = dayPortions(eaters) > 0 || eating ? ['breakfast', 'lunch'] : notFasting ? ['lunch'] : [];
  const items = ramadanDayItems(jobs, day, settings, { tired, notFasting, ramadanDay, gender });
  for (const slot of meals) {
    const r = daytime?.[slot];
    if (r)
      items.push({
        id: `day-${slot}`,
        at: `${day.date}T${slot === 'breakfast' ? '08:00' : '12:30'}`,
        icon: slot === 'breakfast' ? 'egg' : 'utensils',
        title: slot === 'breakfast' ? 'Morning meal' : 'Lunch',
        minutes: minutesOf(r),
        dishName: r.name,
        recipeId: r.id,
      });
  }
  items.sort((a, b) => a.at.localeCompare(b.at));
  const recipeLink = (r: RecipeRow) => (
    <Link href={`/dashboard/recipes/c-${r.id}`} className="text-primary hover:underline">
      {trn(r.name)}
    </Link>
  );
  // Before Ramadan, show day 1 as if it were this time of day.
  const hhmm = clock ? `${String(clock.getHours()).padStart(2, '0')}:${String(clock.getMinutes()).padStart(2, '0')}` : '00:00';
  const [now, next] = nowAndNext(items, done, `${day.date}T${hhmm}`);
  const finish = (id: string) => remember(new Set(done).add(id), tired);

  const dish = (i: DayItem) =>
    i.dishName ? (
      i.recipeId ? (
        <Link href={`/dashboard/recipes/c-${i.recipeId}?portions=${portions}`} className="block truncate text-sm text-primary hover:underline">
          {trn(i.dishName)}
        </Link>
      ) : (
        <span className="block truncate text-sm text-muted-foreground">{trn(i.dishName)}</span>
      )
    ) : null;

  if (!clock) return null;

  return (
    <div className="space-y-3">
      <Card>
        <CardContent className="space-y-4 p-5">
          <p className="text-2xl font-bold text-foreground">{notFasting ? tr('Maghrib at {0}', [format12h(day.maghrib)]) : tr('Iftar at {0}', [format12h(day.maghrib)])}</p>

          {items.filter((i) => i.until).map((i) => (
            <p key={i.id} className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <SetupGlyph icon={i.icon} size={18} /> {trn(i.title)} · {format12h(i.at.slice(11))} – {format12h(i.until!)}
            </p>
          ))}
          {ramadanDay >= 20 && (
            <div className="rounded-2xl bg-primary p-4 text-primary-foreground">
              <p className="text-lg font-bold">{tr('The last ten nights')}</p>
              <p className="text-sm">{tr('Seek Laylat al-Qadr. Keep the rest of the day light.')}</p>
              {oddNightTonight(ramadanDay) !== null && (
                <div className="mt-3 space-y-2 rounded-xl bg-background p-3 text-foreground">
                  <p className="text-sm font-bold">{tr('Tonight is an odd night: {0}', [oddNightTonight(ramadanDay)!])}</p>
                  {ODD_NIGHT_PLAN.map((x) => (
                    <p key={x.title} className="flex items-start gap-2 text-sm">
                      <SetupGlyph icon={x.icon} size={18} /> {tr(x.title)}
                    </p>
                  ))}
                </div>
              )}
              <Link href="/dashboard/quran" className="mt-2 inline-block text-sm font-bold underline">
                {tr('Quran & duas')}
              </Link>
            </div>
          )}

          {now ? (
            <div className="rounded-2xl border-2 border-primary p-4">
              <p className="text-sm font-semibold text-primary">{tr('Now')} · {format12h(now.at.slice(11))}</p>
              <div className="mt-1 flex items-start gap-3">
                <SetupGlyph icon={now.icon} size={26} />
                <div className="min-w-0 flex-1">
                  <p className="text-lg font-semibold text-foreground">{trn(now.title)}</p>
                  {dish(now)}
                  {now.minutes > 0 && <p className="text-sm text-muted-foreground">{tr('{0} min', [now.minutes])}</p>}
                </div>
              </div>
              <Button className="mt-3 w-full" onClick={() => finish(now.id)}>
                <Check className="me-2 h-4 w-4" /> {tr('Done')}
              </Button>
            </div>
          ) : (
            <p className="rounded-2xl border p-4 text-sm font-semibold text-foreground">{tr('That’s everything for today.')}</p>
          )}

          {next && (
            <div className="px-1">
              <p className="text-sm text-muted-foreground">{tr('After that')} · {format12h(next.at.slice(11))}</p>
              <p className="flex items-center gap-2 font-medium text-foreground">
                <SetupGlyph icon={next.icon} size={18} /> {trn(next.title)}
              </p>
              {dish(next)}
            </div>
          )}

          {someDays(eaters) && (
            <Button variant={eating ? 'secondary' : 'outline'} className="w-full" aria-pressed={eating} onClick={toggleEating}>
              <Utensils className="me-2 h-4 w-4" /> {tr('Someone is eating today')}
            </Button>
          )}
          {(eating || notFasting) && daytime && (
            <div className="space-y-1 rounded-xl border p-3 text-sm">
              {leftover && (
                <p className="text-muted-foreground">
                  {tr('Any left from yesterday? Warm it first:')} {recipeLink(leftover)}
                </p>
              )}
              {meals.map((slot) =>
                daytime[slot] ? (
                  <p key={slot} className="text-foreground">
                    <span className="font-semibold">{slot === 'breakfast' ? tr('Morning meal') : tr('Lunch')}:</span> {recipeLink(daytime[slot]!)}
                  </p>
                ) : null
              )}
            </div>
          )}

          <Button variant={tired ? 'secondary' : 'outline'} className="w-full" aria-pressed={tired} onClick={() => remember(done, !tired)}>
            <Moon className="me-2 h-4 w-4" /> {tr('I’m tired today')}
          </Button>
          {tired && <p className="text-sm text-muted-foreground">{tr('A lighter day. That is enough for today.')}</p>}
          {tired && jobs.some((j) => j.kind === 'ahead' && canWait(j)) && (
            <p className="text-sm text-muted-foreground">{tr('Tonight’s prep is left out, so tomorrow’s cooking may take a little longer.')}</p>
          )}
          {tired && quickMain && (
            <button type="button" onClick={quickMain.use} className="w-full rounded-xl border p-3 text-start hover:bg-muted">
              <span className="block text-sm font-semibold text-foreground">{tr('Cook this instead: {0}', [trn(quickMain.name)])}</span>
              <span className="block text-xs text-muted-foreground">{tr('{0} min', [quickMain.minutes])}</span>
            </button>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3 text-sm font-semibold">
            <button type="button" className="text-primary hover:underline" aria-expanded={all} onClick={() => setAll(!all)}>
              {all ? tr('Show only what’s now') : tr('See my whole day')}
            </button>
            <button type="button" className={cn('hover:underline', notFasting ? 'text-foreground' : 'text-primary')} aria-pressed={notFasting} disabled={saving} onClick={toggleFasting}>
              {notFasting ? tr('I am fasting today after all') : tr('I’m not fasting today')}
            </button>
          </div>
          {notFasting && (
            <p className="text-sm text-muted-foreground">
              {started ? tr('Counted as one day to make up. Only you can see this.') : tr('Days are counted from the first day of Ramadan. Only you will see them.')}
            </p>
          )}
        </CardContent>
      </Card>

      {all && (
        <ol className="space-y-2">
          {items.map((i) => (
            <li key={i.id} className={cn('flex items-center gap-3 rounded-2xl border bg-card p-3', done.has(i.id) && 'opacity-60')}>
              <span className="w-16 shrink-0 text-sm font-bold tabular-nums text-foreground">{format12h(i.at.slice(11))}</span>
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted">
                <SetupGlyph icon={i.icon} size={20} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-foreground">{trn(i.title)}</span>
                {dish(i)}
              </span>
              {done.has(i.id) ? (
                <Check className="h-4 w-4 shrink-0 text-primary" aria-label={tr('Done')} />
              ) : i.until ? (
                <span className="shrink-0 text-xs font-semibold text-foreground">{tr('until {0}', [format12h(i.until)])}</span>
              ) : (
                i.minutes > 0 && <span className="shrink-0 text-xs font-semibold text-foreground">{tr('{0} min', [i.minutes])}</span>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
