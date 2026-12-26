'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ArrowLeft, Check, Loader2, Minus, Plus } from 'lucide-react';

import {
  ACTIVITY_CHOICES,
  DEFAULT_SLEEP,
  DEFAULT_WAKE,
  newActivity,
  type Activity,
  ALLERGY_CHOICES,
  COOK_AHEAD_CHOICES,
  CUISINE_CHOICES,
  DIET_CHOICES,
  DISLIKE_CHOICES,
  EMPTY_PROFILE,
  GOAL_CHOICES,
  MEAL_CHOICES,
  MORNING_MINUTES,
  RAMADAN_MEAL_CHOICES,
  REST_MINUTES,
  SETUP_STEPS,
  WEEKDAYS,
  WEEKDAY_SHORT,
  choicesInText,
  formatTime,
  fromRows,
  shiftTime,
  stepReady,
  toMealPreferences,
  toRow,
  withTextChoices,
  type Choice,
  type KitchenProfile,
} from '@/features/kitchen-setup/setup-core';
import { getLang, tr } from '@/lib/i18n';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import { CuisinePicker } from '@/features/kitchen-setup/cuisine-picker';

type Db = { from: (t: string) => any };

const TITLES: Record<(typeof SETUP_STEPS)[number], [string, string]> = {
  family: ['Who is eating at home?', 'Count everyone you usually cook for.'],
  allergies: ['Any allergies at home?', 'Tap all that apply. Recipes with these are never shown.'],
  dislikes: ['Anything you’d rather not eat?', 'Pick from the list or write it in your own words.'],
  cuisines: ['Which kitchens do you love?', 'Recipes will come from these. Pick as many as you like.'],
  diets: ['How do you like to eat?', 'Pick any that fit. You can change them any time.'],
  goals: ['What matters to you right now?', 'Pick any, or write your own.'],
  meals: ['Which meals should Firdam plan?', 'Pick as many as you like.'],
  busy: ['When are you busy?', 'Your usual work or school days. We plan cooking around them.'],
  cookTimes: ['When do you like to cook?', 'Pick all that work. We split each recipe to fit.'],
};

/**
 * The kitchen setup: nine questions, one per page, asked before any recipe.
 * Allergies, diets and cuisines go to meal_preferences (what the planner and
 * filters read); everything else to kitchen_profiles. The app has the same screens.
 */
export function KitchenSetup() {
  const supabase = useMemo(() => createSupabaseBrowserClient() as unknown as Db, []);
  const router = useRouter();
  const lang = getLang();
  const [p, setP] = useState<KitchenProfile | null>(null);
  const [prefs, setPrefs] = useState<Record<string, unknown> | null>(null);
  const [i, setI] = useState(0);
  const [saving, setSaving] = useState(false);
  const [otherActivity, setOtherActivity] = useState('');
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      supabase.from('kitchen_profiles').select('*').maybeSingle(),
      supabase.from('meal_preferences').select('*').maybeSingle(),
    ]).then(([k, m]: { data: Record<string, unknown> | null }[]) => {
      setPrefs(m.data);
      setP(k.data || m.data ? fromRows(k.data, m.data as never) : { ...EMPTY_PROFILE });
    });
  }, [supabase]);

  if (!p) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-label={tr('Loading')} />
      </div>
    );
  }

  const step = SETUP_STEPS[i];
  const set = (patch: Partial<KitchenProfile>) => setP({ ...p, ...patch });
  const toggle = (list: string[], key: string) => (list.includes(key) ? list.filter((k) => k !== key) : [...list, key]);
  const last = i === SETUP_STEPS.length - 1;

  const save = async (skipped: boolean) => {
    setSaving(true);
    setProblem(null);
    const now = new Date().toISOString();
    const final: KitchenProfile = {
      ...p,
      allergies: withTextChoices(p.allergies, p.allergiesNote, ALLERGY_CHOICES),
      dislikes: withTextChoices(p.dislikes, p.dislikesNote, DISLIKE_CHOICES),
      goals: withTextChoices(p.goals, p.goalsNote, GOAL_CHOICES),
    };
    const k = await supabase
      .from('kitchen_profiles')
      .upsert({ ...toRow(final), done_at: skipped ? null : now, skipped, updated_at: now }, { onConflict: 'user_id' });
    const mp = skipped
      ? { error: null }
      : await supabase.from('meal_preferences').upsert(
          {
            planning_duration: (prefs?.planning_duration as number) ?? 7,
            use_pantry_first: (prefs?.use_pantry_first as boolean) ?? false,
            ...toMealPreferences(final),
            updated_at: now,
          },
          { onConflict: 'user_id' }
        );
    setSaving(false);
    if (k.error || mp.error) {
      setProblem(tr('Couldn’t save. Check your connection and try again.'));
      return;
    }
    router.replace('/dashboard/kitchen');
  };

  const next = () => (last ? save(false) : setI(i + 1));
  const [title, sub] = TITLES[step];

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-xl flex-col gap-6 px-4 py-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => (i === 0 ? router.back() : setI(i - 1))}
          aria-label={tr('Back')}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border bg-card"
        >
          <ArrowLeft className="h-5 w-5 rtl:rotate-180" />
        </button>
        <div className="flex flex-1 gap-1" aria-label={tr('Step {0} of {1}', [i + 1, SETUP_STEPS.length])}>
          {SETUP_STEPS.map((s, n) => (
            <span key={s} className={cn('h-1 flex-1 rounded-full', n <= i ? 'bg-foreground' : 'bg-border')} />
          ))}
        </div>
        <button type="button" onClick={() => save(true)} disabled={saving} className="text-sm font-semibold text-muted-foreground">
          {tr('Later')}
        </button>
      </div>

      <div className="space-y-2">
        <h1 className="text-4xl font-extrabold leading-tight tracking-tight">{tr(title)}</h1>
        <p className="text-muted-foreground">{tr(sub)}</p>
      </div>

      <div className="flex flex-1 flex-col gap-5">
        {step === 'family' && (
          <div className="space-y-3">
            <Stepper label={tr('Adults')} sub={tr('Including you')} value={p.family.adults} onChange={(v) => set({ family: { ...p.family, adults: v } })} />
            <Stepper label={tr('Children')} sub={tr('They get a milder version when needed')} value={p.family.children} onChange={(v) => set({ family: { ...p.family, children: v } })} />
          </div>
        )}

        {step === 'allergies' && (
          <>
            <Tiles choices={ALLERGY_CHOICES} picked={p.allergies} onToggle={(k) => set({ allergies: toggle(p.allergies, k) })} />
            <OwnWords
              label={tr('Something else? Write it here')}
              value={p.allergiesNote}
              onChange={(v) => set({ allergiesNote: v })}
              found={choicesInText(p.allergiesNote, ALLERGY_CHOICES)}
              choices={ALLERGY_CHOICES}
              unknownWarning={tr('We couldn’t match this to an allergy we can filter. Please check ingredients for it yourself, or pick from the list.')}
            />
          </>
        )}

        {step === 'dislikes' && (
          <>
            <Chips choices={DISLIKE_CHOICES} picked={p.dislikes} onToggle={(k) => set({ dislikes: toggle(p.dislikes, k) })} />
            <OwnWords
              label={tr('Something else? Write it here')}
              value={p.dislikesNote}
              onChange={(v) => set({ dislikesNote: v })}
              found={choicesInText(p.dislikesNote, DISLIKE_CHOICES)}
              choices={DISLIKE_CHOICES}
            />
          </>
        )}

        {step === 'cuisines' && <CuisinePicker options={CUISINE_CHOICES} suggest={10} picked={p.cuisines} onToggle={(k) => set({ cuisines: toggle(p.cuisines, k) })} />}

        {step === 'diets' && (
          <Tiles
            choices={DIET_CHOICES}
            picked={p.diets}
            onToggle={(k) =>
              set({ diets: k === 'Everything' ? (p.diets.includes(k) ? [] : ['Everything']) : toggle(p.diets.filter((d) => d !== 'Everything'), k) })
            }
          />
        )}

        {step === 'goals' && (
          <>
            <Tiles choices={GOAL_CHOICES} picked={p.goals} onToggle={(k) => set({ goals: toggle(p.goals, k) })} />
            <OwnWords label={tr('Something else? Write it here')} value={p.goalsNote} onChange={(v) => set({ goalsNote: v })} found={choicesInText(p.goalsNote, GOAL_CHOICES)} choices={GOAL_CHOICES} />
          </>
        )}

        {step === 'meals' && (
          <>
            <Tiles choices={MEAL_CHOICES} picked={p.meals} onToggle={(k) => set({ meals: toggle(p.meals, k) })} />
            <Label>{tr('During Ramadan')}</Label>
            <Tiles choices={RAMADAN_MEAL_CHOICES} picked={p.ramadanMeals} onToggle={(k) => set({ ramadanMeals: toggle(p.ramadanMeals, k) })} />
          </>
        )}

        {step === 'busy' && (
          <>
            <Label>{tr('Days you are out')}</Label>
            <div className="grid grid-cols-7 gap-1.5">
              {WEEKDAYS.map((d) => {
                const on = p.busy.days.includes(d);
                return (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={on}
                    onClick={() => set({ busy: { ...p.busy, days: on ? p.busy.days.filter((x) => x !== d) : [...p.busy.days, d] } })}
                    className={cn('h-12 rounded-2xl border text-sm font-bold', on ? 'border-foreground bg-foreground text-background' : 'bg-card')}
                  >
                    {tr(WEEKDAY_SHORT[d])}
                  </button>
                );
              })}
            </div>
            {p.busy.days.length > 0 && (
              <div className="grid grid-cols-2 gap-3">
                <TimeStepper label={tr('You leave at')} value={p.busy.leave} lang={lang} onChange={(v) => set({ busy: { ...p.busy, leave: v } })} />
                <TimeStepper label={tr('You get home at')} value={p.busy.back} lang={lang} onChange={(v) => set({ busy: { ...p.busy, back: v } })} />
              </div>
            )}
            <Label>{tr('Your day')}</Label>
            <div className="grid grid-cols-2 gap-3">
              <TimeStepper label={tr('You wake up at')} value={p.busy.wake || DEFAULT_WAKE} lang={lang} onChange={(v) => set({ busy: { ...p.busy, wake: v } })} />
              <TimeStepper label={tr('You go to sleep at')} value={p.busy.sleep || DEFAULT_SLEEP} lang={lang} onChange={(v) => set({ busy: { ...p.busy, sleep: v } })} />
            </div>
            <Label>{tr('Other things in your day')}</Label>
            <p className="-mt-2 text-sm text-muted-foreground">{tr('Nothing is planned in the kitchen during them.')}</p>
            {(p.busy.activities ?? []).map((a, n) => {
              const put = (next: Partial<Activity>) => set({ busy: { ...p.busy, activities: (p.busy.activities ?? []).map((x, j) => (j === n ? { ...x, ...next } : x)) } });
              return (
                <div key={n} className="space-y-3 rounded-2xl border bg-card p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold">{tr(a.label)}</span>
                    <button type="button" className="text-sm font-semibold text-[#7A3229]" onClick={() => set({ busy: { ...p.busy, activities: (p.busy.activities ?? []).filter((_, j) => j !== n) } })}>
                      {tr('Remove')}
                    </button>
                  </div>
                  <div className="grid grid-cols-7 gap-1.5">
                    {WEEKDAYS.map((d) => {
                      const on = a.days.includes(d);
                      return (
                        <button key={d} type="button" aria-pressed={on} onClick={() => put({ days: on ? a.days.filter((x) => x !== d) : [...a.days, d] })} className={cn('h-10 rounded-xl border text-xs font-bold', on ? 'border-foreground bg-foreground text-background' : 'bg-card')}>
                          {tr(WEEKDAY_SHORT[d])}
                        </button>
                      );
                    })}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <TimeStepper label={tr('From')} value={a.from} lang={lang} onChange={(v) => put({ from: v })} />
                    <TimeStepper label={tr('To')} value={a.to} lang={lang} onChange={(v) => put({ to: v })} />
                  </div>
                </div>
              );
            })}
            <div className="flex flex-wrap gap-2">
              {ACTIVITY_CHOICES.filter((c) => !(p.busy.activities ?? []).some((a) => a.label === c)).map((c) => (
                <button key={c} type="button" onClick={() => set({ busy: { ...p.busy, activities: [...(p.busy.activities ?? []), newActivity(c)] } })} className="rounded-full border bg-card px-4 py-2 text-sm font-semibold">
                  + {tr(c)}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <input value={otherActivity} onChange={(e) => setOtherActivity(e.target.value)} placeholder={tr('Something else')} className="h-11 flex-1 rounded-2xl border bg-card px-4" />
              <button type="button" disabled={!otherActivity.trim()} onClick={() => { set({ busy: { ...p.busy, activities: [...(p.busy.activities ?? []), newActivity(otherActivity.trim().slice(0, 40))] } }); setOtherActivity(''); }} className="h-11 rounded-2xl border px-4 font-bold disabled:opacity-40">
                {tr('Add')}
              </button>
            </div>
            <Label>{tr('Cook ahead on free days?')}</Label>
            <div className="grid grid-cols-3 gap-2">
              {COOK_AHEAD_CHOICES.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  aria-pressed={p.cookAhead === c.key}
                  onClick={() => set({ cookAhead: c.key })}
                  className={cn('h-12 rounded-2xl border font-bold', p.cookAhead === c.key ? 'border-foreground bg-foreground text-background' : 'bg-card')}
                >
                  {tr(c.label)}
                </button>
              ))}
            </div>
          </>
        )}

        {step === 'cookTimes' && (
          <div className="space-y-3">
            {p.busy.days.length > 0 && (
              <p className="rounded-2xl bg-muted px-4 py-3 text-sm">
                {tr('On work days you get home at {0}.', [formatTime(p.busy.back, lang)])}
              </p>
            )}
            <Slot
              title={tr('In the morning, before work')}
              sub={tr('Small jobs: a dough, a marinade, soaking')}
              on={p.cookSlots.morning}
              onToggle={() => set({ cookSlots: { ...p.cookSlots, morning: !p.cookSlots.morning } })}
            >
              <MiniChoice values={MORNING_MINUTES} value={p.cookSlots.morningMinutes} onPick={(v) => set({ cookSlots: { ...p.cookSlots, morningMinutes: v } })} />
            </Slot>
            <Slot title={tr('Right when I get home')} sub={tr('Start cooking straight away')} on={p.cookSlots.whenHome} onToggle={() => set({ cookSlots: { ...p.cookSlots, whenHome: !p.cookSlots.whenHome } })} />
            <Slot
              title={tr('After a rest')}
              sub={tr('Firdam keeps this time free for you')}
              on={p.cookSlots.afterRest}
              onToggle={() => set({ cookSlots: { ...p.cookSlots, afterRest: !p.cookSlots.afterRest } })}
            >
              <MiniChoice values={REST_MINUTES} value={p.cookSlots.restMinutes} onPick={(v) => set({ cookSlots: { ...p.cookSlots, restMinutes: v } })} />
            </Slot>
            <Slot title={tr('Later in the evening')} sub={tr('After dinner, or after taraweeh in Ramadan')} on={p.cookSlots.evening} onToggle={() => set({ cookSlots: { ...p.cookSlots, evening: !p.cookSlots.evening } })} />
            <Slot title={tr('On my day off')} sub={tr('Cook ahead for the busy days')} on={p.cookSlots.dayOff} onToggle={() => set({ cookSlots: { ...p.cookSlots, dayOff: !p.cookSlots.dayOff } })} />
          </div>
        )}
      </div>

      {problem && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {problem}
        </p>
      )}
      <button
        type="button"
        onClick={next}
        disabled={saving || !stepReady(step, p)}
        className="flex h-14 w-full items-center justify-center rounded-2xl bg-primary text-lg font-bold text-primary-foreground disabled:opacity-50"
      >
        {saving ? <Loader2 className="h-5 w-5 animate-spin" /> : last ? tr('Show my recipes') : tr('Next')}
      </button>
    </div>
  );
}

function Label({ children }: { children: ReactNode }) {
  return <span className="text-sm font-bold text-muted-foreground">{children}</span>;
}

function Tiles({ choices, picked, onToggle }: { choices: Choice[]; picked: string[]; onToggle: (k: string) => void }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {choices.map((c) => {
        const on = picked.includes(c.key);
        return (
          <button
            key={c.key}
            type="button"
            aria-pressed={on}
            onClick={() => onToggle(c.key)}
            className={cn(
              'relative flex min-h-[76px] items-end rounded-3xl border p-4 text-start text-base font-bold leading-tight transition-colors',
              on ? 'border-foreground bg-foreground text-background' : 'bg-card hover:bg-muted'
            )}
          >
            {on && (
              <span className="absolute end-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-[#C49A6C] text-[#3B2A24]">
                <Check className="h-4 w-4" />
              </span>
            )}
            {tr(c.label)}
          </button>
        );
      })}
    </div>
  );
}

export function Chips({ choices, picked, onToggle }: { choices: Choice[]; picked: string[]; onToggle: (k: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {choices.map((c) => {
        const on = picked.includes(c.key);
        return (
          <button
            key={c.key}
            type="button"
            aria-pressed={on}
            onClick={() => onToggle(c.key)}
            className={cn('h-11 rounded-full border px-4 font-semibold', on ? 'border-foreground bg-foreground text-background' : 'bg-card hover:bg-muted')}
          >
            {tr(c.label)}
          </button>
        );
      })}
    </div>
  );
}

function OwnWords({
  label,
  value,
  onChange,
  found,
  choices,
  unknownWarning,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  found: string[];
  choices: Choice[];
  unknownWarning?: string;
}) {
  return (
    <div className="space-y-2">
      <label className="block space-y-2">
        <Label>{label}</Label>
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value.slice(0, 300))}
          rows={2}
          className="w-full rounded-2xl border bg-card px-4 py-3 text-base outline-none focus:ring-2 focus:ring-ring"
        />
      </label>
      {value.trim().length > 2 &&
        (found.length ? (
          <p className="text-sm text-muted-foreground">
            {tr('We understood: {0}', [found.map((k) => tr(choices.find((c) => c.key === k)?.label ?? k)).join(', ')])}
          </p>
        ) : (
          unknownWarning && <p className="text-sm font-medium text-destructive">{unknownWarning}</p>
        ))}
    </div>
  );
}

export function Stepper({ label, sub, value, onChange }: { label: string; sub: string; value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex items-center gap-3 rounded-3xl border bg-card p-4">
      <div className="flex-1">
        <div className="text-lg font-bold">{label}</div>
        <div className="text-sm text-muted-foreground">{sub}</div>
      </div>
      <button type="button" aria-label={tr('Fewer')} onClick={() => onChange(Math.max(0, value - 1))} className="flex h-11 w-11 items-center justify-center rounded-full border">
        <Minus className="h-4 w-4" />
      </button>
      <span className="w-8 text-center text-2xl font-extrabold" aria-live="polite">
        {value}
      </span>
      <button type="button" aria-label={tr('More')} onClick={() => onChange(Math.min(30, value + 1))} className="flex h-11 w-11 items-center justify-center rounded-full border">
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}

export function TimeStepper({ label, value, lang, onChange }: { label: string; value: string; lang: string; onChange: (v: string) => void }) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <div className="flex items-center gap-2 rounded-2xl border bg-card p-2">
        <button type="button" aria-label={tr('Earlier')} onClick={() => onChange(shiftTime(value, -30))} className="flex h-10 w-10 items-center justify-center rounded-full border">
          <Minus className="h-4 w-4" />
        </button>
        <span className="flex-1 text-center text-lg font-extrabold" aria-live="polite">
          {formatTime(value, lang)}
        </span>
        <button type="button" aria-label={tr('Later')} onClick={() => onChange(shiftTime(value, 30))} className="flex h-10 w-10 items-center justify-center rounded-full border">
          <Plus className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

function Slot({ title, sub, on, onToggle, children }: { title: string; sub: string; on: boolean; onToggle: () => void; children?: ReactNode }) {
  return (
    <div className={cn('rounded-3xl border p-4 transition-colors', on ? 'border-foreground bg-foreground text-background' : 'bg-card')}>
      <button type="button" aria-pressed={on} onClick={onToggle} className="flex w-full items-center gap-3 text-start">
        <span className="flex-1">
          <span className="block font-bold">{title}</span>
          <span className={cn('block text-sm', on ? 'opacity-80' : 'text-muted-foreground')}>{sub}</span>
        </span>
        <span className={cn('flex h-7 w-7 items-center justify-center rounded-full', on ? 'bg-[#C49A6C] text-[#3B2A24]' : 'border-2')}>
          {on && <Check className="h-4 w-4" />}
        </span>
      </button>
      {on && children && <div className="mt-3">{children}</div>}
    </div>
  );
}

function MiniChoice({ values, value, onPick }: { values: number[]; value: number; onPick: (v: number) => void }) {
  return (
    <div className="flex gap-2">
      {values.map((v) => (
        <button
          key={v}
          type="button"
          aria-pressed={v === value}
          onClick={() => onPick(v)}
          className={cn('h-9 rounded-full px-3 text-sm font-bold', v === value ? 'bg-[#C49A6C] text-[#3B2A24]' : 'bg-white/10')}
        >
          {v >= 60 ? tr('{0} h {1}', [Math.floor(v / 60), v % 60 ? String(v % 60) : '']).trim() : tr('{0} min', [v])}
        </button>
      ))}
    </div>
  );
}
