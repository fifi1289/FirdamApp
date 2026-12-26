'use client';

import { useEffect, useMemo, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { loadRamadanNights, nightsInARow, setRamadanNight } from '@/features/ramadan/ramadan-nights';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import { tr } from '@/lib/i18n';

/**
 * "30 nights in the kitchen": one dot per night of Ramadan, filled when the family
 * cooked their planned iftar. Quiet, on the Today tab: no pop-ups, no streak alarms.
 */
export function RamadanNightsCard({ dates, today, started }: { dates: string[]; today: string; started: boolean }) {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [done, setDone] = useState<Set<string> | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    loadRamadanNights(supabase, dates)
      .then(setDone)
      .catch(() => setDone(new Set()));
  }, [supabase, dates]);

  const tonight = !!done?.has(today);
  const toggle = async () => {
    if (!done || !started) return;
    setBusy(true);
    try {
      await setRamadanNight(supabase, today, !tonight);
      const next = new Set(done);
      if (tonight) next.delete(today);
      else next.add(today);
      setDone(next);
    } catch (e) {
      toast.error(tr('Could not save'), { description: e instanceof Error ? e.message : undefined });
    } finally {
      setBusy(false);
    }
  };

  const count = done ? dates.filter((d) => done.has(d)).length : 0;
  const row = done ? nightsInARow(dates, done, today) : 0;

  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-semibold">{tr('30 nights in the kitchen')}</h3>
        <span className="text-sm font-semibold text-primary">{tr('{0} of {1} nights', [count, dates.length])}</span>
      </div>
      <p className="mt-0.5 text-sm text-muted-foreground">
        {started ? (row > 1 ? tr('{0} nights in a row. Keep going.', [row]) : tr('Tick each night you cook your planned iftar.')) : tr('Starts on the first night of Ramadan: tick each night you cook your planned iftar.')}
      </p>
      <div className="mt-3 grid grid-cols-10 gap-1.5" aria-hidden="true">
        {dates.map((d) => (
          <span key={d} className={cn('aspect-square rounded-full border', done?.has(d) ? 'border-primary bg-primary' : d === today && started ? 'border-primary' : 'border-border bg-muted')} />
        ))}
      </div>
      <Button className="mt-3" variant={tonight ? 'outline' : 'default'} disabled={!started || !done || busy} onClick={toggle}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : tonight ? <Check className="h-4 w-4" /> : null}
        {tonight ? tr('Done for tonight') : tr('We cooked tonight’s iftar')}
      </Button>
    </div>
  );
}
