'use client';

import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { addQuranPages, EID_LIST, KHATMA_CHOICES, loadQuranGoal, PAGE_STEPS, QURAN_PAGES, setQuranGoal, type QuranGoal } from '@/features/ramadan/ramadan-family';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { locale, tr } from '@/lib/i18n';

/** One Quran goal for the whole family: everyone adds their pages, one total is shown. */
export function FamilyQuranCard({ year, day, started }: { year: number; day: number; started: boolean }) {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [goal, setGoal] = useState<QuranGoal | null>(null);
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState(0);

  useEffect(() => {
    loadQuranGoal(supabase, year).then(setGoal).catch(() => setGoal(null));
  }, [supabase, year]);

  if (!goal) return null;
  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    try {
      await work();
      setGoal(await loadQuranGoal(supabase, year));
    } catch {
      toast.error(tr('Could not save'), { description: tr('Check your connection and try again.') });
    } finally {
      setBusy(false);
    }
  };
  const total = goal.khatmas * QURAN_PAGES;
  const left = Math.max(0, total - goal.pages);
  const each = Math.ceil(left / (Math.max(1, started ? 31 - day : 30) * goal.people));

  return (
    <Card>
      <CardContent className="space-y-3 p-5">
        <h3 className="font-semibold text-foreground">{tr('Family Quran goal')}</h3>
        {!goal.khatmas ? (
          <>
            <p className="text-sm text-muted-foreground">{tr('How many times will your family finish the Quran together?')}</p>
            <div className="flex gap-2">
              {KHATMA_CHOICES.map((k) => (
                <Button key={k} variant="outline" className="flex-1" disabled={busy} onClick={() => run(() => setQuranGoal(supabase, year, k))}>
                  {k === 1 ? tr('1 time') : tr('{0} times', [k])}
                </Button>
              ))}
            </div>
          </>
        ) : (
          <>
            <p className="text-lg font-bold text-foreground">{tr('{0} of {1} pages', [goal.pages, total])}</p>
            <div className="h-3 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, (goal.pages / total) * 100)}%` }} />
            </div>
            <p className="text-sm text-muted-foreground">{left ? tr('About {0} pages a day for each person', [each]) : tr('Your family reached its goal. May Allah accept it.')}</p>
            {started ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-foreground">{tr('I read')}</span>
                {PAGE_STEPS.map((n) => (
                  <Button key={n} variant="outline" size="sm" disabled={busy} onClick={() => run(async () => { await addQuranPages(supabase, year, day, n); setLast(n); })}>
                    +{n}
                  </Button>
                ))}
                {last > 0 && (
                  <Button variant="ghost" size="sm" disabled={busy} onClick={() => run(async () => { await addQuranPages(supabase, year, day, -last); setLast(0); })}>
                    {tr('Undo')}
                  </Button>
                )}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">{tr('Pages are counted from the first day of Ramadan.')}</p>
            )}
            <button type="button" className="text-sm font-semibold text-primary hover:underline" disabled={busy} onClick={() => run(() => setQuranGoal(supabase, year, 0))}>
              {tr('Change the goal')}
            </button>
          </>
        )}
      </CardContent>
    </Card>
  );
}

/** How far Eid is, and a short list so it does not arrive all at once. */
export function EidCard({ year, day, started, start }: { year: number; day: number; started: boolean; start: string }) {
  const key = `firdam.ramadan-eid.${year}`;
  const [done, setDone] = useState<string[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      setDone(JSON.parse(window.localStorage.getItem(key) ?? '[]') as string[]);
    } catch {
      // The list simply starts empty.
    }
  }, [key]);

  const toggle = (id: string) => {
    const next = done.includes(id) ? done.filter((x) => x !== id) : [...done, id];
    setDone(next);
    try {
      window.localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // Not remembered on this device.
    }
  };
  const eid = new Date(`${start}T12:00:00`);
  eid.setDate(eid.getDate() + 30);

  return (
    <Card>
      <CardContent className="space-y-3 p-5">
        <h3 className="font-semibold text-foreground">
          {started ? tr('Eid al-Fitr in about {0} days', [Math.max(1, 31 - day)]) : tr('Eid al-Fitr: around {0}', [eid.toLocaleDateString(locale(), { day: 'numeric', month: 'long' })])}
        </h3>
        <p className="text-sm text-muted-foreground">{tr('The day depends on the moon sighting.')}</p>
        <button type="button" className="text-sm font-semibold text-primary hover:underline" aria-expanded={open} onClick={() => setOpen(!open)}>
          {tr('Get ready for Eid ({0} of {1})', [done.length, EID_LIST.length])}
        </button>
        {open &&
          EID_LIST.map((x) => (
            <label key={x.id} className="flex min-h-11 items-center gap-3 text-sm text-foreground">
              <input type="checkbox" className="h-5 w-5 accent-primary" checked={done.includes(x.id)} onChange={() => toggle(x.id)} />
              {tr(x.title)}
            </label>
          ))}
      </CardContent>
    </Card>
  );
}
