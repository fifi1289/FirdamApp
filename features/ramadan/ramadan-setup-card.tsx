'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Loader2, Minus, Plus } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import type { RecipeRow } from '@/features/meals/plan-core';
import { IFTAR_COURSES, RAMADAN_SLOTS, type IftarCourse } from '@/features/ramadan/ramadan-plan';
import {
  COOK_TIMES,
  COURSE_ICON,
  DEFAULT_RAMADAN,
  KITCHEN_TIMES,
  RAMADAN_HEALTH,
  SETUP_ICONS,
  healthNotes,
  ramadanSettingsRow,
  readRamadanSettings,
  type RamadanSettings,
  type SetupIcon,
} from '@/features/ramadan/ramadan-setup';
import { tr, trn } from '@/lib/i18n';

export function SetupGlyph({ icon, size = 24, className }: { icon: SetupIcon; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      {SETUP_ICONS[icon].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

/** The family's Ramadan answers: null until loaded, then the saved ones or null if never set up. */
export function useRamadanSettings() {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [settings, setSettings] = useState<RamadanSettings | null | undefined>(undefined);
  useEffect(() => {
    const from = supabase.from as unknown as (t: string) => { select: (c: string) => { maybeSingle: () => Promise<{ data: Record<string, unknown> | null }> } };
    from
      .call(supabase, 'ramadan_settings')
      .select('*')
      .maybeSingle()
      .then(({ data }) => setSettings(readRamadanSettings(data)))
      .catch(() => setSettings(null));
  }, [supabase]);
  const save = useCallback(
    async (next: RamadanSettings) => {
      setSettings(next);
      const from = supabase.from as unknown as (t: string) => { upsert: (row: unknown) => Promise<{ error: { message: string } | null }> };
      const { error } = await from.call(supabase, 'ramadan_settings').upsert(ramadanSettingsRow(next));
      if (error) throw new Error(error.message);
    },
    [supabase]
  );
  return { settings, save };
}

/** A big tappable tile: an icon (or a photo) and a few words. */
function Tile({ on, onClick, icon, photo, label, sub }: { on: boolean; onClick: () => void; icon?: SetupIcon; photo?: string | null; label: string; sub?: string }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        'relative flex flex-col items-center gap-2 overflow-hidden rounded-2xl border-2 bg-card text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
        photo ? 'pb-2' : 'px-2 py-3',
        on ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/40'
      )}
    >
      {photo !== undefined ? (
        photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt="" loading="lazy" className="aspect-[4/3] w-full object-cover" />
        ) : (
          <span className="flex aspect-[4/3] w-full items-center justify-center bg-muted text-muted-foreground">
            <SetupGlyph icon="plate" size={28} />
          </span>
        )
      ) : icon ? (
        <span className={cn('inline-flex h-12 w-12 items-center justify-center rounded-full', on ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground')}>
          <SetupGlyph icon={icon} />
        </span>
      ) : null}
      <span className="px-1 text-sm font-semibold leading-tight text-foreground">{label}</span>
      {sub && <span className="px-1 text-xs leading-tight text-muted-foreground">{sub}</span>}
      {on && (
        <span className="absolute end-2 top-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground shadow">
          <Check className="h-3.5 w-3.5" />
        </span>
      )}
    </button>
  );
}

function Counter({ icon, label, value, onChange, min = 0 }: { icon: SetupIcon; label: string; value: number; onChange: (n: number) => void; min?: number }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border-2 border-border bg-card p-3">
      <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-muted">
        <SetupGlyph icon={icon} />
      </span>
      <span className="flex-1 text-sm font-semibold">{label}</span>
      <Button type="button" variant="outline" size="icon" aria-label={tr('Fewer')} disabled={value <= min} onClick={() => onChange(value - 1)}>
        <Minus className="h-4 w-4" />
      </Button>
      <span className="w-6 text-center text-lg font-bold tabular-nums">{value}</span>
      <Button type="button" variant="outline" size="icon" aria-label={tr('More')} disabled={value >= 30} onClick={() => onChange(value + 1)}>
        <Plus className="h-4 w-4" />
      </Button>
    </div>
  );
}

const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

/** The cuisines that have Ramadan dishes, most dishes first, each with one of its photos. */
export function ramadanCuisines(recipes: RecipeRow[]): { name: string; photo: string | null; count: number }[] {
  const by = new Map<string, { photo: string | null; count: number }>();
  for (const r of recipes) {
    const c = r.cuisine?.name;
    if (!c) continue;
    const e = by.get(c) ?? { photo: null, count: 0 };
    e.count++;
    if (!e.photo && r.image_path) e.photo = r.image_path;
    by.set(c, e);
  }
  return Array.from(by, ([name, e]) => ({ name, ...e }))
    .filter((c) => c.count >= 5)
    .sort((a, b) => b.count - a.count);
}

/** "Set up your Ramadan": every answer is a tap on a picture. */
export function RamadanSetupForm({
  initial,
  cuisines,
  onSave,
  onCancel,
}: {
  initial: RamadanSettings;
  cuisines: { name: string; photo: string | null }[];
  onSave: (s: RamadanSettings) => Promise<void>;
  onCancel?: () => void;
}) {
  const [s, setS] = useState<RamadanSettings>(initial);
  const [all, setAll] = useState(false);
  const [saving, setSaving] = useState(false);
  const shown = all ? cuisines : cuisines.slice(0, 12);
  const set = <K extends keyof RamadanSettings>(k: K, v: RamadanSettings[K]) => setS((p) => ({ ...p, [k]: v }));
  const notes = healthNotes(s.health);

  return (
    <Card>
      <CardContent className="space-y-7 p-5">
        <div>
          <h2 className="text-xl font-bold text-foreground">{tr('Set up your Ramadan')}</h2>
          <p className="text-sm text-muted-foreground">{tr('Tap what fits your family. You can change it any time.')}</p>
        </div>

        <section className="space-y-3">
          <h3 className="font-semibold">{tr('Cuisines for suhoor and iftar')}</h3>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
            <Tile on={!s.cuisines.length} onClick={() => set('cuisines', [])} icon="sun" label={tr('Surprise me')} sub={tr('A mix from everywhere')} />
            {shown.map((c) => (
              <Tile key={c.name} on={s.cuisines.includes(c.name)} onClick={() => set('cuisines', toggle(s.cuisines, c.name))} photo={c.photo} label={trn(c.name)} />
            ))}
          </div>
          {cuisines.length > 12 && (
            <Button type="button" variant="ghost" size="sm" onClick={() => setAll((a) => !a)}>
              {all ? tr('Fewer cuisines') : tr('All {0} cuisines', [cuisines.length])}
            </Button>
          )}
        </section>

        <section className="space-y-3">
          <h3 className="font-semibold">{tr('How many are you cooking for at iftar')}</h3>
          <div className="grid gap-2 sm:grid-cols-2">
            <Counter icon="bowlBig" label={tr('Adults')} value={s.iftarAdults} min={1} onChange={(n) => set('iftarAdults', n)} />
            <Counter icon="bowlSmall" label={tr('Children')} value={s.iftarChildren} onChange={(n) => set('iftarChildren', n)} />
          </div>
          <a href="/dashboard/kitchen/guests?occasion=iftar" className="flex items-center gap-3 rounded-2xl border-2 border-dashed border-border p-3 text-sm hover:border-primary/40">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-muted">
              <SetupGlyph icon="cup" size={20} />
            </span>
            <span className="flex-1">
              <span className="block font-semibold">{tr('Guests for iftar?')}</span>
              <span className="block text-xs text-muted-foreground">{tr('Plan a menu and the timing for the evening they come.')}</span>
            </span>
          </a>
        </section>

        <section className="space-y-3">
          <h3 className="font-semibold">{tr('Who is fasting')}</h3>
          <p className="text-xs text-muted-foreground">{tr('For suhoor quantities.')}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <Counter icon="bowlBig" label={tr('Adults')} value={s.adults} min={1} onChange={(n) => set('adults', n)} />
            <Counter icon="bowlSmall" label={tr('Children')} value={s.children} onChange={(n) => set('children', n)} />
          </div>
        </section>

        <section className="space-y-3">
          <h3 className="font-semibold">{tr('When you cook')}</h3>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {COOK_TIMES.map((c) => (
              <Tile key={c.key} on={s.cookTimes.includes(c.key)} onClick={() => set('cookTimes', toggle(s.cookTimes, c.key))} icon={c.icon} label={tr(c.label)} sub={tr(c.sub)} />
            ))}
          </div>
        </section>

        <section className="space-y-3">
          <h3 className="font-semibold">{tr('Time in the kitchen before iftar')}</h3>
          <div className="grid grid-cols-4 gap-2">
            {KITCHEN_TIMES.map((m) => (
              <Tile key={m} on={s.kitchenMinutes === m} onClick={() => set('kitchenMinutes', m)} icon="alarm" label={m < 60 ? tr('{0} min', [m]) : m === 60 ? tr('1 hour') : m === 90 ? tr('1½ hours') : tr('2 hours')} />
            ))}
          </div>
          <p className="text-xs text-muted-foreground">{tr('Hands-on time. Soup and dessert are made for two days at a time.')}</p>
        </section>

        <section className="space-y-3">
          <h3 className="font-semibold">{tr('At iftar')}</h3>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {RAMADAN_SLOTS.filter((x) => x.key !== 'suhoor').map((x) => (
              <Tile
                key={x.key}
                on={s.courses.includes(x.key as IftarCourse)}
                onClick={() => {
                  const next = toggle(s.courses, x.key as IftarCourse);
                  // Keep them in meal order, and at least one.
                  if (next.length) set('courses', IFTAR_COURSES.filter((c) => next.includes(c)));
                }}
                icon={COURSE_ICON[x.key]}
                label={tr(x.label)}
              />
            ))}
          </div>
        </section>

        <section className="space-y-3">
          <h3 className="font-semibold">{tr('Suhoor')}</h3>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Tile on={s.balancedSuhoor} onClick={() => set('balancedSuhoor', !s.balancedSuhoor)} icon="egg" label={tr('Balanced suhoor')} sub={tr('Protein and slow energy for a long day')} />
          </div>
        </section>

        <section className="space-y-3">
          <h3 className="font-semibold">{tr('Health needs')}</h3>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Tile on={!s.health.length} onClick={() => set('health', [])} icon="check" label={tr('None')} />
            {RAMADAN_HEALTH.map((h) => (
              <Tile key={h.key} on={s.health.includes(h.key)} onClick={() => set('health', toggle(s.health, h.key))} icon={h.icon} label={tr(h.label)} />
            ))}
          </div>
          {notes.length > 0 && (
            <ul className="space-y-1 rounded-xl bg-muted/60 p-3 text-sm text-muted-foreground">
              {notes.map((n) => (
                <li key={n}>{tr(n)}</li>
              ))}
            </ul>
          )}
        </section>

        <section className="space-y-3">
          <h3 className="font-semibold">{tr('Reminders')}</h3>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Tile on={s.reminders} onClick={() => set('reminders', !s.reminders)} icon="bell" label={tr('Remind me on my phone')} sub={tr('In the Firdam app')} />
          </div>
        </section>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            disabled={saving || !s.cookTimes.length}
            onClick={async () => {
              setSaving(true);
              try {
                await onSave(s);
              } finally {
                setSaving(false);
              }
            }}
          >
            {saving && <Loader2 className="me-2 h-4 w-4 animate-spin" />}
            {tr('Save my Ramadan')}
          </Button>
          {onCancel && (
            <Button type="button" variant="ghost" onClick={onCancel}>
              {tr('Cancel')}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

/** The answers at a glance, as icons, with Edit. */
export function RamadanSummary({ s, onEdit }: { s: RamadanSettings; onEdit: () => void }) {
  const chip = (icon: SetupIcon, label: string) => (
    <span key={`${icon}-${label}`} className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-xs font-semibold text-foreground">
      <SetupGlyph icon={icon} size={15} /> {label}
    </span>
  );
  return (
    <Card>
      <CardContent className="flex flex-wrap items-start gap-3 p-4">
        <div className="min-w-0 flex-1 space-y-2">
          <p className="font-bold text-foreground">{tr('Your Ramadan')}</p>
          <div className="flex flex-wrap gap-1.5">
            {chip('bowlBig', s.iftarChildren ? tr('{0} adults, {1} children', [s.iftarAdults, s.iftarChildren]) : s.iftarAdults === 1 ? tr('1 adult') : tr('{0} adults', [s.iftarAdults]))}
            {chip('plate', s.cuisines.length ? s.cuisines.slice(0, 3).map((c) => trn(c)).join(', ') + (s.cuisines.length > 3 ? ` +${s.cuisines.length - 3}` : '') : tr('Surprise me'))}
            {s.cookTimes.map((k) => {
              const c = COOK_TIMES.find((x) => x.key === k)!;
              return chip(c.icon, tr(c.label));
            })}
            {chip('alarm', s.kitchenMinutes < 60 ? tr('{0} min', [s.kitchenMinutes]) : s.kitchenMinutes === 60 ? tr('1 hour') : s.kitchenMinutes === 90 ? tr('1½ hours') : tr('2 hours'))}
            {s.courses.map((k) => chip(COURSE_ICON[k], tr(RAMADAN_SLOTS.find((x) => x.key === k)!.label)))}
            {s.health.map((k) => {
              const h = RAMADAN_HEALTH.find((x) => x.key === k)!;
              return chip(h.icon, tr(h.label));
            })}
          </div>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={onEdit}>
          <SetupGlyph icon="pencil" size={15} className="me-1.5" /> {tr('Edit')}
        </Button>
      </CardContent>
    </Card>
  );
}

/** On the Ramadan page: "Set up your Ramadan" until it's done, then the answers with Edit. */
export function RamadanHubSetup() {
  const { settings } = useRamadanSettings();
  if (settings === undefined) return null;
  if (settings) return <RamadanSummary s={settings} onEdit={() => (window.location.href = '/dashboard/ramadan/meals?setup=1')} />;
  return (
    <a href="/dashboard/ramadan/meals?setup=1" className="flex items-center gap-4 rounded-2xl border-2 border-dashed border-primary/50 bg-primary/5 p-4 transition-colors hover:bg-primary/10">
      <span className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
        <SetupGlyph icon="moon" size={28} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold text-foreground">{tr('Set up your Ramadan')}</span>
        <span className="block text-sm text-muted-foreground">{tr('Cuisines, who is fasting, when you cook and health needs: a few taps.')}</span>
      </span>
    </a>
  );
}

export { DEFAULT_RAMADAN };
