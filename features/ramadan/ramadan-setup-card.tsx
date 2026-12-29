'use client';

import { toast } from 'sonner';
import { loadGender, saveGender, type Gender } from '@/features/ramadan/ramadan-family';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Check, ChevronDown, Loader2, Minus, Plus } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import { cuisineNames, type RecipeRow } from '@/features/meals/plan-core';
import { IFTAR_COURSES, RAMADAN_SLOTS, type IftarCourse } from '@/features/ramadan/ramadan-plan';
import { ALLERGY_CHOICES } from '@/features/kitchen-setup/setup-core';
import {
  ALLERGY_ICON,
  BUSY_KINDS,
  COOK_TIMES,
  COURSE_ICON,
  DEFAULT_RAMADAN,
  EVENINGS,
  FREEZERS,
  HOME_FROM,
  KITCHEN_TIMES,
  RAMADAN_DIETS,
  RAMADAN_HEALTH,
  SETUP_ICONS,
  healthNotes,
  ramadanSettingsRow,
  readRamadanSettings,
  startingWeek,
  weekGroups,
  type BusyKind,
  type BusyTime,
  type FamilySafety,
  type RamadanSettings,
  type SetupIcon,
} from '@/features/ramadan/ramadan-setup';
import { loadRamadanShare } from '@/features/ramadan/ramadan-share';
import { getLang, tr, trn } from '@/lib/i18n';
import { format12h } from '@/lib/prayer/prayer';
import { CuisinePicker } from '@/features/kitchen-setup/cuisine-picker';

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
    const from = supabase.from as unknown as (t: string) => {
      select: (c: string) => {
        maybeSingle: () => Promise<{ data: Record<string, unknown> | null }>;
      };
    };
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
      const from = supabase.from as unknown as (t: string) => {
        upsert: (row: unknown) => Promise<{ error: { message: string } | null }>;
      };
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

const WEEK_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
/** Times every half hour, for the busy-time pickers. */
const HALF_HOURS = Array.from({ length: 40 }, (_, i) => {
  const m = 4 * 60 + i * 30;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
});
const showTime = (t: string) => (getLang() === 'en' ? format12h(t) : t);
/** "Mon–Fri", "Tue, Thu". */
const daysLabel = (days: number[]) => {
  const run = days.length > 2 && days.every((d, i) => i === 0 || d === days[i - 1]! + 1);
  return run ? `${tr(WEEK_SHORT[days[0]!]!)}–${tr(WEEK_SHORT[days[days.length - 1]!]!)}` : days.map((d) => tr(WEEK_SHORT[d]!)).join(', ');
};

/** Optional: the busy times of each day of the week (work, school run, a class…). */
function WeekEditor({ week, onChange }: { week: BusyTime[][]; onChange: (w: BusyTime[][] | null) => void }) {
  const [day, setDay] = useState(1);
  const [kind, setKind] = useState<BusyKind>('work');
  const [from, setFrom] = useState('09:00');
  const [to, setTo] = useState('17:00');
  const setDayTimes = (d: number, list: BusyTime[]) => onChange(week.map((x, i) => (i === d ? [...list].sort((a, b) => a.from.localeCompare(b.from)) : x)));
  return (
    <div className="space-y-3 rounded-2xl border p-3">
      <div className="flex flex-wrap gap-1.5" role="tablist">
        {WEEK_SHORT.map((label, d) => (
          <button
            key={label}
            type="button"
            role="tab"
            aria-selected={day === d}
            onClick={() => setDay(d)}
            className={cn('rounded-full px-3 py-1.5 text-sm font-semibold', day === d ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground')}
          >
            {tr(label)}
            {week[d]!.length ? <span className="ms-1 opacity-70">·{week[d]!.length}</span> : null}
          </button>
        ))}
      </div>
      {week[day]!.length ? (
        <ul className="space-y-1.5">
          {week[day]!.map((b, i) => {
            const k = BUSY_KINDS.find((x) => x.key === b.kind)!;
            return (
              <li key={`${b.from}-${i}`} className="flex items-center gap-2 rounded-xl bg-muted px-3 py-2 text-sm">
                <SetupGlyph icon={k.icon} size={16} />
                <span className="flex-1 font-semibold">{tr(k.label)}</span>
                <span className="text-muted-foreground">
                  {showTime(b.from)} – {showTime(b.to)}
                </span>
                <button type="button" aria-label={tr('Remove')} onClick={() => setDayTimes(day, week[day]!.filter((_, j) => j !== i))} className="rounded-full p-1 hover:bg-background">
                  <Minus className="h-4 w-4" />
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">{tr('Free all day.')}</p>
      )}
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {BUSY_KINDS.map((k) => (
          <Tile key={k.key} on={kind === k.key} onClick={() => setKind(k.key)} icon={k.icon} label={tr(k.label)} />
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <label className="flex items-center gap-1.5">
          {tr('From')}
          <select value={from} onChange={(e) => setFrom(e.target.value)} className="rounded-lg border bg-background px-2 py-1.5">
            {HALF_HOURS.map((t) => (
              <option key={t} value={t}>
                {showTime(t)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-1.5">
          {tr('To')}
          <select value={to} onChange={(e) => setTo(e.target.value)} className="rounded-lg border bg-background px-2 py-1.5">
            {HALF_HOURS.map((t) => (
              <option key={t} value={t}>
                {showTime(t)}
              </option>
            ))}
          </select>
        </label>
        <Button type="button" size="sm" disabled={to <= from} onClick={() => setDayTimes(day, [...week[day]!, { kind, from, to }])}>
          <Plus className="me-1 h-4 w-4" /> {tr('Add')}
        </Button>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => onChange(week.map((x, i) => (i >= 1 && i <= 5 ? week[day]!.map((b) => ({ ...b })) : x)))}>
          {tr('Copy this day to Monday–Friday')}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => onChange(null)}>
          {tr('Stop using the week')}
        </Button>
      </div>
    </div>
  );
}


/** The cuisines that have Ramadan dishes, most dishes first, each with one of its photos. */
export function ramadanCuisines(recipes: RecipeRow[]): { name: string; photo: string | null; count: number }[] {
  const by = new Map<string, { photo: string | null; count: number }>();
  for (const r of recipes) {
    for (const c of cuisineNames(r)) {
      const e = by.get(c) ?? { photo: null, count: 0 };
      e.count++;
      if (!e.photo && r.image_path) e.photo = r.image_path;
      by.set(c, e);
    }
  }
  return Array.from(by, ([name, e]) => ({ name, ...e }))
    .filter((c) => c.count >= 5)
    .sort((a, b) => b.count - a.count);
}
/** Optional and private: only words the day fittingly. Saved as soon as it is tapped. */
function RamadanMe() {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [gender, setGender] = useState<Gender>(null);
  useEffect(() => {
    loadGender(supabase).then(setGender);
  }, [supabase]);
  const choose = (g: Gender) => {
    const next = gender === g ? null : g;
    setGender(next);
    saveGender(supabase, next).catch(() => toast.error(tr('Could not save')));
  };
  return (
    <section className="space-y-2">
      <h3 className="font-semibold">{tr('You are (optional)')}</h3>
      <div className="flex gap-2">
        {(['sister', 'brother'] as const).map((g) => (
          <Button key={g} type="button" variant={gender === g ? 'default' : 'outline'} aria-pressed={gender === g} onClick={() => choose(g)}>
            {tr(g === 'sister' ? 'A sister' : 'A brother')}
          </Button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">{tr('Only for you. It words your day, for example Jumu’ah on Friday.')}</p>
    </section>
  );
}


/** "Set up your Ramadan": every answer is a tap on a picture. */
export function RamadanSetupForm({
  initial,
  safety,
  cuisines,
  onSave,
  onCancel,
}: {
  initial: RamadanSettings;
  safety: FamilySafety;
  cuisines: { name: string; photo: string | null }[];
  onSave: (s: RamadanSettings, safety: FamilySafety) => Promise<void>;
  onCancel?: () => void;
}) {
  const [s, setS] = useState<RamadanSettings>(initial);
  // Allergies first, always: shown from the family profile, and asked when there is none yet.
  // "No allergies" must be tapped; it is never assumed.
  const [allergies, setAllergies] = useState<string[]>(safety.allergies);
  const [diets, setDiets] = useState<string[]>(safety.diets);
  const [noAllergies, setNoAllergies] = useState(safety.answered && !safety.allergies.length);
  const allergyAnswered = noAllergies || allergies.length > 0;
  const otherAllergies = allergies.filter((a) => !ALLERGY_CHOICES.some((c) => c.key === a));
  const [saving, setSaving] = useState(false);
  const photos = new Map(cuisines.map((c) => [c.name, c.photo]));
  const set = <K extends keyof RamadanSettings>(k: K, v: RamadanSettings[K]) => setS((p) => ({ ...p, [k]: v }));
  const notes = healthNotes(s.health);

  return (
    <Card>
      <CardContent className="space-y-7 p-5">
        <div>
          <h2 className="text-xl font-bold text-foreground">{tr('Set up your Ramadan')}</h2>
          <p className="text-sm text-muted-foreground">{tr('Tap what fits your family. You can change it any time.')}</p>
        </div>

        <RamadanMe />

        <section className="space-y-3 rounded-2xl border-2 border-primary/30 bg-primary/5 p-4">
          <h3 className="flex items-center gap-2 font-semibold">
            <SetupGlyph icon="shield" size={20} /> {tr('Allergies in your family')}
          </h3>
          <p className="text-xs text-muted-foreground">{tr('Every dish in your plan is checked against these. They are saved for Kitchen, Lunchbox and Guests too.')}</p>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
            <Tile
              on={noAllergies}
              onClick={() => {
                setNoAllergies(true);
                setAllergies([]);
              }}
              icon="check"
              label={tr('No allergies')}
            />
            {ALLERGY_CHOICES.map((c) => (
              <Tile
                key={c.key}
                on={allergies.includes(c.key)}
                onClick={() => {
                  setNoAllergies(false);
                  setAllergies(toggle(allergies, c.key));
                }}
                icon={ALLERGY_ICON[c.key] ?? 'shield'}
                label={tr(c.label)}
              />
            ))}
          </div>
          {otherAllergies.length > 0 && <p className="text-xs text-muted-foreground">{tr('Also avoided: {0}', [otherAllergies.join(', ')])}</p>}
          <h4 className="pt-1 text-sm font-semibold">{tr('Way of eating')}</h4>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            <Tile
              on={!diets.some((d) => RAMADAN_DIETS.some((x) => x.key === d))}
              onClick={() => setDiets(diets.filter((d) => !RAMADAN_DIETS.some((x) => x.key === d)))}
              icon="plate"
              label={tr('A bit of everything')}
            />
            {RAMADAN_DIETS.map((d) => (
              <Tile key={d.key} on={diets.includes(d.key)} onClick={() => setDiets(toggle(diets, d.key))} icon={d.icon} label={tr(d.label)} />
            ))}
          </div>
        </section>

        <section className="space-y-3">
          <h3 className="font-semibold">{tr('Cuisines for suhoor and iftar')}</h3>
          <CuisinePicker
            options={cuisines.map((c) => ({ key: c.name }))}
            picked={s.cuisines}
            onToggle={(name) => set('cuisines', toggle(s.cuisines, name))}
            suggest={11}
            listClassName="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6"
            first={<Tile on={!s.cuisines.length} onClick={() => set('cuisines', [])} icon="sun" label={tr('Surprise me')} sub={tr('A mix from everywhere')} />}
            renderItem={(o, on, flip) => <Tile on={on} onClick={flip} photo={photos.get(o.key) ?? null} label={trn(o.key)} />}
          />
        </section>

        <section className="space-y-3">
          <h3 className="font-semibold">{tr('How many are you cooking for at iftar')}</h3>
          <div className="grid gap-2 sm:grid-cols-2">
            <Counter icon="bowlBig" label={tr('Adults')} value={s.iftarAdults} min={1} onChange={(n) => setS((p) => ({ ...p, iftarAdults: n, adults: p.adults === p.iftarAdults ? n : p.adults }))} />
            <Counter icon="bowlSmall" label={tr('Children')} value={s.iftarChildren} onChange={(n) => setS((p) => ({ ...p, iftarChildren: n }))} />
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

        <details className="group rounded-2xl border-2 border-border">
          <summary className="flex cursor-pointer list-none items-center gap-3 p-4 font-semibold [&::-webkit-details-marker]:hidden">
            <span className="flex-1">
              {tr('More options')}
              <span className="block text-xs font-normal text-muted-foreground">{tr('Your day, kitchen time, freezer and reminders')}</span>
            </span>
            <ChevronDown aria-hidden className="h-5 w-5 transition-transform group-open:rotate-180" />
          </summary>
          <div className="space-y-7 px-4 pb-4">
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
              <Tile
                key={m}
                on={s.kitchenMinutes === m}
                onClick={() => set('kitchenMinutes', m)}
                icon="alarm"
                label={m < 60 ? tr('{0} min', [m]) : m === 60 ? tr('1 hour') : m === 90 ? tr('1½ hours') : tr('2 hours')}
              />
            ))}
          </div>
          <p className="text-xs text-muted-foreground">{tr('Hands-on time. Soup and dessert are made for two days at a time.')}</p>
        </section>

        <section className="space-y-3">
          <h3 className="font-semibold">{tr('When is someone home to cook on weekdays?')}</h3>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {HOME_FROM.map((h) => (
              <Tile key={h.key} on={s.homeFrom === h.key} onClick={() => set('homeFrom', h.key)} icon={h.icon} label={tr(h.label)} />
            ))}
          </div>
          {s.homeFrom === 'maghrib' && <p className="text-xs text-muted-foreground">{tr('Iftar is cooked the evening before and warmed at maghrib.')}</p>}
        </section>

        <section className="space-y-3">
          <h3 className="font-semibold">{tr('Your week, day by day (optional)')}</h3>
          <p className="text-xs text-muted-foreground">{tr('Add the times you are busy (work, school run, a class…). The plan keeps the kitchen out of them.')}</p>
          {s.week ? (
            <WeekEditor week={s.week} onChange={(w) => set('week', w)} />
          ) : (
            <Button type="button" variant="outline" onClick={() => set('week', startingWeek(s))}>
              <SetupGlyph icon="calendar" size={16} className="me-1.5" /> {tr('Set times for each day')}
            </Button>
          )}
        </section>

        <section className="space-y-3">
          <h3 className="font-semibold">{tr('What fills your evenings?')}</h3>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {EVENINGS.map((e) => (
              <Tile key={e.key} on={s.evenings.includes(e.key)} onClick={() => set('evenings', toggle(s.evenings, e.key))} icon={e.icon} label={tr(e.label)} />
            ))}
          </div>
          <p className="text-xs text-muted-foreground">{tr('Evening kitchen jobs only go in the time left free.')}</p>
        </section>

        <section className="space-y-3">
          <h3 className="font-semibold">{tr('Freezer space')}</h3>
          <div className="grid grid-cols-3 gap-2">
            {FREEZERS.map((f) => (
              <Tile key={f.key} on={s.freezer === f.key} onClick={() => set('freezer', f.key)} icon={f.icon} label={tr(f.label)} sub={tr(f.sub)} />
            ))}
          </div>
        </section>

        <section className="space-y-3">
          <h3 className="font-semibold">{tr('The last ten nights')}</h3>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Tile
              on={s.lastTen}
              onClick={() => set('lastTen', !s.lastTen)}
              icon="star"
              label={tr('Make them lighter')}
              sub={s.freezer === 'none' ? tr('Short dishes, more time for worship') : tr('Freezer meals and short dishes, more time for worship')}
            />
          </div>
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
                  if (next.length)
                    set(
                      'courses',
                      IFTAR_COURSES.filter((c) => next.includes(c))
                    );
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
          <h3 className="font-semibold">{tr('Reminders')}</h3>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Tile on={s.reminders} onClick={() => set('reminders', !s.reminders)} icon="bell" label={tr('Remind me on my phone')} sub={tr('In the Firdam app')} />
          </div>
        </section>
          </div>
        </details>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            disabled={saving || !s.cookTimes.length || !allergyAnswered}
            onClick={async () => {
              setSaving(true);
              try {
                await onSave(s, { allergies, diets, answered: true });
              } finally {
                setSaving(false);
              }
            }}
          >
            {saving && <Loader2 className="me-2 h-4 w-4 animate-spin" />}
            {tr('Save and choose recipes')}
          </Button>
          {onCancel && (
            <Button type="button" variant="ghost" onClick={onCancel}>
              {tr('Cancel')}
            </Button>
          )}
        </div>
        {!allergyAnswered && <p className="text-sm font-medium text-destructive">{tr('Tap your family’s allergies, or “No allergies”, to continue.')}</p>}
      </CardContent>
    </Card>
  );
}

/** The answers at a glance, as icons, with Edit: "Ramadan settings", folded into groups. */
export function RamadanSummary({ s, onEdit }: { s: RamadanSettings; onEdit: () => void }) {
  const chip = (icon: SetupIcon, label: string) => (
    <span key={`${icon}-${label}`} className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-xs font-semibold text-foreground">
      <SetupGlyph icon={icon} size={15} /> {label}
    </span>
  );
  const people = peopleLabel(s.iftarAdults, s.iftarChildren);
  const cuisines = s.cuisines.length
    ? s.cuisines
        .slice(0, 3)
        .map((c) => trn(c))
        .join(', ') + (s.cuisines.length > 3 ? ` +${s.cuisines.length - 3}` : '')
    : tr('Surprise me');
  const group = (title: string, chips: ReactNode[]) =>
    chips.some(Boolean) ? (
      <div className="space-y-1.5">
        <p className="text-xs font-semibold text-muted-foreground">{tr(title)}</p>
        <div className="flex flex-wrap gap-1.5">{chips}</div>
      </div>
    ) : null;
  return (
    <Card>
      <CardContent className="p-4">
        <details className="group">
          <summary className="flex cursor-pointer list-none items-center gap-3 [&::-webkit-details-marker]:hidden">
            <div className="min-w-0 flex-1">
              <p className="font-bold text-foreground">{tr('Ramadan settings')}</p>
              <p className="truncate text-sm text-muted-foreground">
                {people} · {cuisines}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={(e) => {
                e.preventDefault();
                onEdit();
              }}
            >
              <SetupGlyph icon="pencil" size={15} className="me-1.5" /> {tr('Edit')}
            </Button>
            <ChevronDown aria-hidden className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
          </summary>
          <div className="mt-4 space-y-3">
            {group('Family and food', [
              chip('bowlBig', people),
              chip('plate', cuisines),
              ...s.courses.map((k) => chip(COURSE_ICON[k], tr(RAMADAN_SLOTS.find((x) => x.key === k)!.label))),
              ...s.health.map((k) => {
                const h = RAMADAN_HEALTH.find((x) => x.key === k)!;
                return chip(h.icon, tr(h.label));
              }),
            ])}
            {group('Your days', [
              ...(s.week
                ? weekGroups(s.week).map((g) =>
                    chip(BUSY_KINDS.find((k) => k.key === g.kind)!.icon, `${tr(BUSY_KINDS.find((k) => k.key === g.kind)!.label)} · ${daysLabel(g.days)} · ${showTime(g.from)}–${showTime(g.to)}`)
                  )
                : [s.homeFrom !== 'allday' ? chip(HOME_FROM.find((h) => h.key === s.homeFrom)!.icon, tr(HOME_FROM.find((h) => h.key === s.homeFrom)!.label)) : null]),
              ...s.cookTimes.map((k) => {
                const c = COOK_TIMES.find((x) => x.key === k)!;
                return chip(c.icon, tr(c.label));
              }),
              chip('alarm', s.kitchenMinutes < 60 ? tr('{0} min', [s.kitchenMinutes]) : s.kitchenMinutes === 60 ? tr('1 hour') : s.kitchenMinutes === 90 ? tr('1½ hours') : tr('2 hours')),
              s.freezer !== 'small' ? chip(FREEZERS.find((f) => f.key === s.freezer)!.icon, tr(FREEZERS.find((f) => f.key === s.freezer)!.label)) : null,
              s.lastTen ? chip('star', tr('Lighter last ten nights')) : null,
            ])}
            {group(
              'Evenings',
              s.evenings.map((k) => {
                const e = EVENINGS.find((x) => x.key === k)!;
                return chip(e.icon, tr(e.label));
              })
            )}
          </div>
        </details>
      </CardContent>
    </Card>
  );
}

/** "2 adults, 1 child", with the right plural in every language. */
function peopleLabel(adults: number, children: number): string {
  const a = adults === 1 ? tr('1 adult') : tr('{0} adults', [adults]);
  if (!children) return a;
  return `${a}, ${children === 1 ? tr('1 child') : tr('{0} children', [children])}`;
}

/** On the Ramadan page: "Set up your Ramadan" until it's done, then the answers with Edit. */
export function RamadanHubSetup() {
  const { settings: own } = useRamadanSettings();
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  // Someone else in the household set up Ramadan: show their plan's settings.
  const [family, setFamily] = useState<RamadanSettings | null | undefined>(undefined);
  useEffect(() => {
    loadRamadanShare(supabase)
      .then((sh) => setFamily(sh?.shared ? sh.settings : null))
      .catch(() => setFamily(null));
  }, [supabase]);
  const settings = own === undefined || family === undefined ? undefined : (own ?? family);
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
