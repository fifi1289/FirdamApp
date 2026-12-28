'use client';

import { useState } from 'react';
import { ChevronDown, Minus, Plus } from 'lucide-react';

import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { SetupGlyph } from '@/features/ramadan/ramadan-setup-card';
import type { DayEaters } from '@/features/ramadan/ramadan-setup';
import { tr, trn } from '@/lib/i18n';

const GROUPS = [
  { count: 'children', all: 'childrenAll', label: 'Child', icon: 'backpack' },
  { count: 'adults', all: 'adultsAll', label: 'Adult', icon: 'soup' },
] as const;

/** Who at home eats during the day: how many, and all Ramadan or some days. No names, no reason. */
export function RamadanDayEaters({ value, onChange }: { value: DayEaters; onChange: (v: DayEaters) => void }) {
  const [open, setOpen] = useState(false);
  const total = value.adults + value.children;
  return (
    <Card>
      <CardContent className="p-4">
        <button type="button" className="flex w-full items-center gap-2 text-start" aria-expanded={open} onClick={() => setOpen(!open)}>
          <span className="flex-1 font-semibold text-foreground">{tr('Is anyone eating during the day?')}</span>
          {total > 0 && <span className="text-sm font-bold text-primary">{trn(total)}</span>}
          <ChevronDown className={cn('h-4 w-4 text-muted-foreground transition-transform', open && 'rotate-180')} />
        </button>
        {open && (
          <div className="mt-3 space-y-4">
            <p className="text-sm text-muted-foreground">{tr('A child, an elderly person, someone who is ill…')}</p>
            {GROUPS.map((g) => {
              const n = value[g.count];
              const label = tr(g.label);
              return (
                <div key={g.count} className="space-y-2">
                  <div className="flex items-center gap-3">
                    <SetupGlyph icon={g.icon} size={22} />
                    <span className="flex-1 font-medium text-foreground">{label}</span>
                    <button type="button" className="rounded-full border p-2 disabled:opacity-40" disabled={n === 0} aria-label={tr('Fewer: {0}', [label])} onClick={() => onChange({ ...value, [g.count]: n - 1 })}>
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="w-6 text-center font-bold tabular-nums">{trn(n)}</span>
                    <button type="button" className="rounded-full border p-2 disabled:opacity-40" disabled={n >= 30} aria-label={tr('More: {0}', [label])} onClick={() => onChange({ ...value, [g.count]: n + 1 })}>
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                  {n > 0 && (
                    <>
                      <div className="grid grid-cols-2 gap-2">
                        {[true, false].map((all) => (
                          <button
                            key={String(all)}
                            type="button"
                            aria-pressed={value[g.all] === all}
                            onClick={() => onChange({ ...value, [g.all]: all })}
                            className={cn('rounded-xl border p-2 text-sm font-semibold', value[g.all] === all ? 'border-primary bg-primary text-primary-foreground' : 'hover:bg-muted')}
                          >
                            {all ? tr('All Ramadan') : tr('Some days')}
                          </button>
                        ))}
                      </div>
                      <p className="text-xs text-muted-foreground">{value[g.all] ? tr('Their breakfast and lunch are in the plan and the shopping list.') : tr('On the day, tap “Someone is eating today”.')}</p>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
