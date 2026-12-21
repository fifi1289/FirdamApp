'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ChevronLeft, ChevronRight, Loader2, RefreshCw, Users } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { MealImage } from '@/features/meals/meal-image';
import { Chips, Stepper, TimeStepper } from '@/features/kitchen-setup/kitchen-setup';
import { ALLERGY_CHOICES, CUISINE_CHOICES, formatTime } from '@/features/kitchen-setup/setup-core';
import {
  COURSES,
  COURSE_LABEL,
  EMPTY_GUESTS,
  brunchPreset,
  cuisinesForCourse,
  GUEST_NEEDS,
  OCCASIONS,
  defaultCourses,
  guestPlan,
  guestPortions,
  isLate,
  pickMenu,
  type Course,
  type GuestEvent,
  type GuestStep,
  type MenuCandidate,
  type MenuDish,
  type Occasion,
} from '@/features/kitchen-setup/guests-core';
import type { StoredStage } from '@/features/kitchen-setup/day-plan';
import { fetchAllRecipes, fetchRecipeFacts, fetchRecipeNeeds, totalMinutes, type RecipeFacts, type RecipeNeeds, type RecipeSummary } from '@/features/recipes/recipe-api';
import { addAmountsToShopping } from '@/features/recipes/recipe-actions';
import { conflictsWithAllergies, fitsDiet } from '@/lib/recipes/allergens';
import { checkNeeds, Ledger, type PantryLike } from '@/lib/pantry/engine';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { useHousehold } from '@/lib/pantry/portions';
import { getLang, tr, trn } from '@/lib/i18n';
import { cn } from '@/lib/utils';

type Step = 'when' | 'who' | 'menu' | 'plan';
const STEPS: Step[] = ['when', 'who', 'menu', 'plan'];
type Saved = { id: string; event: GuestEvent; menu: MenuDish[] };
type Db = { from: (t: string) => any };

const pad = (n: number) => String(n).padStart(2, '0');
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function fromRow(r: any): Saved {
  return {
    id: r.id,
    event: {
      date: r.event_date,
      time: String(r.arrive_at).slice(0, 5),
      occasions: r.occasions ?? [],
      adults: r.adults,
      children: r.children,
      allergies: r.allergies ?? [],
      needs: r.needs ?? [],
      courses: r.courses ?? [],
      cuisines: r.cuisines ?? [],
    },
    menu: (r.menu ?? []) as MenuDish[],
  };
}

/** A day like "Saturday 26 December", in the app's language. */
export function longDay(date: string, lang: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(lang === 'ar' ? 'ar' : lang === 'fr' ? 'fr-CA' : 'en-CA', { weekday: 'long', day: 'numeric', month: 'long' });
}

/**
 * Guests: when they arrive, who is coming, which courses, then a menu and a plan counted
 * back from the arrival. Saved in guest_events; the app has the same screens.
 */
export function GuestsPlanner() {
  const supabase = useMemo(() => createSupabaseBrowserClient() as unknown as Db, []);
  const lang = getLang();
  const { household } = useHousehold();
  const [saved, setSaved] = useState<Saved[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [step, setStep] = useState<Step | null>(null);
  const [e, setE] = useState<GuestEvent>({ ...EMPTY_GUESTS });
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [recipes, setRecipes] = useState<RecipeSummary[] | null>(null);
  const [facts, setFacts] = useState<Map<string, RecipeFacts> | null>(null);
  const [needs, setNeeds] = useState<Map<string, RecipeNeeds> | null>(null);
  const [family, setFamily] = useState<{ allergies: string[]; cuisines: string[] }>({ allergies: [], cuisines: [] });
  const [pantry, setPantry] = useState<PantryLike[]>([]);
  const [rounds, setRounds] = useState<Partial<Record<Course, number>>>({});
  const [menu, setMenu] = useState<MenuDish[] | null>(null);
  const [stages, setStages] = useState<Record<string, StoredStage[]>>({});
  const [saving, setSaving] = useState(false);
  const [changing, setChanging] = useState<Course | null>(null);

  const load = () =>
    supabase
      .from('guest_events')
      .select('*')
      .gte('event_date', iso(new Date()))
      .order('event_date')
      .then(({ data }: { data: any[] | null }) => setSaved((data ?? []).map(fromRow)));

  useEffect(() => {
    load();
    fetchAllRecipes().then((r) => setRecipes(r.recipes));
    fetchRecipeFacts().then(setFacts);
    fetchRecipeNeeds().then(setNeeds);
    supabase
      .from('meal_preferences')
      .select('allergies, cuisine_preferences')
      .maybeSingle()
      .then(({ data }: { data: any }) =>
        setFamily({ allergies: data?.allergies ?? [], cuisines: Array.from(new Set(Object.values((data?.cuisine_preferences ?? {}) as Record<string, string[]>).flat())) })
      );
    supabase
      .from('pantry_items')
      .select('id, name, quantity, unit')
      .then(({ data }: { data: PantryLike[] | null }) => setPantry(data ?? []));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supabase]);

  // Every recipe safe for the family's and the guests' allergies.
  const allergies = useMemo(() => Array.from(new Set([...family.allergies, ...e.allergies])), [family.allergies, e.allergies]);
  const candidates: MenuCandidate[] = useMemo(() => {
    if (!recipes || !facts) return [];
    const out: MenuCandidate[] = [];
    for (const r of recipes) {
      if (r.source !== 'catalog') continue;
      const f = facts.get(r.key);
      if (!f || !f.ingredients.length || conflictsWithAllergies(f.ingredients, allergies, f.allergens)) continue;
      out.push({
        key: r.key,
        name: r.name,
        mealType: r.mealTypeName ?? r.mealType,
        cuisine: r.cuisine,
        tags: f.tags,
        ingredients: f.ingredients,
        minutes: totalMinutes(r),
        vegetarian: fitsDiet('Vegetarian', f),
        lowSugar: fitsDiet('Low-sugar', f),
      });
    }
    return out;
  }, [recipes, facts, allergies]);
  const byKey = useMemo(() => new Map((recipes ?? []).map((r) => [r.key, r])), [recipes]);

  // The menu: picked fresh while planning, or the saved one.
  useEffect(() => {
    if (step !== 'plan' || openId) return;
    if (!candidates.length) return;
    setMenu(pickMenu(candidates, e, family.cuisines, rounds));
  }, [step, openId, candidates, e, family.cuisines, rounds]);

  // Stages of the menu's recipes.
  const menuIds = (menu ?? []).map((m) => m.key.replace(/^c-/, '')).filter((id) => /^[0-9a-f-]{36}$/.test(id));
  const idKey = menuIds.sort().join(',');
  useEffect(() => {
    if (!idKey) return;
    supabase
      .from('recipe_stages')
      .select('recipe_id, stages')
      .in('recipe_id', idKey.split(','))
      .then(({ data }: { data: { recipe_id: string; stages: StoredStage[] }[] | null }) => setStages(Object.fromEntries((data ?? []).map((r) => [`c-${r.recipe_id}`, r.stages]))));
  }, [supabase, idKey]);

  // What to buy for everyone, after the pantry.
  const shortfalls = useMemo(() => {
    if (!menu || !needs) return [];
    const ledger = new Ledger(pantry);
    const portions = guestPortions(e);
    const out: { name: string; quantity: number | null; unit: string }[] = [];
    for (const m of menu) {
      const n = needs.get(m.key);
      if (!n) continue;
      const check = checkNeeds(n.ingredients, pantry, { factor: portions / (n.servings || portions), ledger, commit: true });
      for (const l of check.lines) if (l.shortfall) out.push(l.shortfall);
    }
    return out;
  }, [menu, needs, pantry, e]);

  const plan: GuestStep[] = useMemo(() => {
    if (!menu || !e.date) return [];
    return guestPlan(
      e,
      menu.map((m) => ({ ...m, stages: stages[m.key] ?? null, minutes: byKey.get(m.key) ? totalMinutes(byKey.get(m.key)!) : 60 })),
      lang,
      new Date(),
      shortfalls.length
    );
  }, [menu, e, stages, byKey, lang, shortfalls.length]);

  // Always from the latest answers, so a tap never brings back an older version.
  const set = (patch: Partial<GuestEvent> | ((cur: GuestEvent) => Partial<GuestEvent>)) =>
    setE((cur) => ({ ...cur, ...(typeof patch === 'function' ? patch(cur) : patch) }));
  const toggle = <T extends string>(list: T[], k: T) => (list.includes(k) ? list.filter((x) => x !== k) : [...list, k]);

  const start = () => {
    setE({ ...EMPTY_GUESTS, date: '' });
    setOpenId(null);
    setMenu(null);
    setRounds({});
    setStep('when');
  };
  const startBrunch = () => {
    const children = household?.children ?? 0;
    setE(brunchPreset({ adults: Math.max(1, (household?.people ?? 2) - children), children }));
    setOpenId(null);
    setMenu(null);
    setRounds({});
    setStep('when');
  };
  // Opened from "Weekend brunch" on the kitchen page.
  const brunchDone = useRef(false);
  useEffect(() => {
    if (brunchDone.current || !household || typeof window === 'undefined' || new URLSearchParams(window.location.search).get('brunch') !== '1') return;
    brunchDone.current = true;
    startBrunch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [household]);
  const open = (s: Saved) => {
    setE(s.event);
    setMenu(s.menu);
    setOpenId(s.id);
    setStep('plan');
  };

  const save = async () => {
    if (!menu) return;
    setSaving(true);
    const row = {
      event_date: e.date,
      arrive_at: e.time,
      occasions: e.occasions,
      adults: e.adults,
      children: e.children,
      allergies: e.allergies,
      needs: e.needs,
      courses: e.courses,
      cuisines: e.cuisines,
      menu,
      steps: plan,
      updated_at: new Date().toISOString(),
    };
    const res = openId ? await supabase.from('guest_events').update(row).eq('id', openId) : await supabase.from('guest_events').insert(row).select('id').single();
    if (res.error) {
      setSaving(false);
      toast.error(tr('Couldn’t save. Check your connection and try again.'));
      return;
    }
    if (!openId && res.data?.id) setOpenId(res.data.id);
    let added = 0;
    if (shortfalls.length) {
      try {
        added = await addAmountsToShopping(shortfalls, `Guests ${e.date}`);
      } catch {
        toast.error(tr('Could not add to your shopping list'));
      }
    }
    setSaving(false);
    toast.success(added ? tr('Saved. Added {0} item{1} to Shopping', [added, added === 1 ? '' : 's']) : tr('Saved'));
    load();
  };

  const setCuisineFor = (course: Course, cuisine: string | null) => {
    set((cur) => {
      const courseCuisines = { ...(cur.courseCuisines ?? {}) };
      if (cuisine) courseCuisines[course] = cuisine;
      else delete courseCuisines[course];
      return { courseCuisines };
    });
    setRounds((r) => ({ ...r, [course]: 0 }));
    setChanging(null);
  };

  const addToShopping = async () => {
    setSaving(true);
    try {
      const n = await addAmountsToShopping(shortfalls, `Guests ${e.date}`);
      toast.success(tr('Added {0} item{1} to Shopping', [n, n === 1 ? '' : 's']));
    } catch {
      toast.error(tr('Could not add to your shopping list'));
    }
    setSaving(false);
  };

  const remove = async () => {
    if (!openId) return;
    await supabase.from('guest_events').delete().eq('id', openId);
    setStep(null);
    setOpenId(null);
    load();
  };

  // ── Start: upcoming visits ──
  if (!step) {
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <Button className="h-12 w-full" onClick={start}>
          <Users className="mr-2 h-4 w-4" /> {tr('Plan for guests')}
        </Button>
        <Button variant="outline" className="h-12 w-full" onClick={startBrunch}>
          {tr('Weekend brunch for the family')}
        </Button>
        {saved === null ? (
          <Loader2 className="mx-auto h-5 w-5 animate-spin text-muted-foreground" aria-label={tr('Loading')} />
        ) : saved.length === 0 ? (
          <p className="rounded-3xl border border-dashed p-6 text-center text-sm text-muted-foreground">
            {tr('No guests planned. Tell Firdam when they arrive and it plans the menu and the cooking back from that time.')}
          </p>
        ) : (
          saved.map((s) => (
            <button key={s.id} type="button" onClick={() => open(s)} className="flex w-full items-center justify-between rounded-3xl border bg-card p-4 text-start hover:bg-muted">
              <span>
                <span className="block font-bold">{longDay(s.event.date, lang)}</span>
                <span className="block text-sm text-muted-foreground">
                  {[formatTime(s.event.time, lang), tr('{0} adults, {1} children', [s.event.adults, s.event.children]), s.menu.map((m) => trn(m.name)).join(', ')].filter(Boolean).join(' · ')}
                </span>
              </span>
              <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground rtl:rotate-180" />
            </button>
          ))
        )}
      </div>
    );
  }

  const i = STEPS.indexOf(step);
  const back = () => (i === 0 || openId ? setStep(null) : setStep(STEPS[i - 1]));
  const header = (title: string, sub: string) => (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <button type="button" onClick={back} aria-label={tr('Back')} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border bg-card">
          <ArrowLeft className="h-5 w-5 rtl:rotate-180" />
        </button>
        {!openId && (
          <div className="flex flex-1 gap-1" aria-label={tr('Step {0} of {1}', [i + 1, STEPS.length])}>
            {STEPS.map((s, n) => (
              <span key={s} className={cn('h-1 flex-1 rounded-full', n <= i ? 'bg-foreground' : 'bg-border')} />
            ))}
          </div>
        )}
      </div>
      <div>
        <h2 className="font-display text-2xl font-semibold text-foreground">{title}</h2>
        <p className="text-sm text-muted-foreground">{sub}</p>
      </div>
    </div>
  );

  if (step === 'when') {
    const first = month.getDay();
    const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const todayIso = iso(new Date());
    const thisMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const loc = lang === 'ar' ? 'ar' : lang === 'fr' ? 'fr-CA' : 'en-CA';
    const weekdays = Array.from({ length: 7 }, (_, d) => new Date(2026, 10, 1 + d).toLocaleDateString(loc, { weekday: 'narrow' })); // 1 Nov 2026 is a Sunday
    return (
      <div className="mx-auto max-w-xl space-y-6">
        {header(tr('When are your guests coming?'), tr('Any day, any time. We’ll plan back from it.'))}
        <div className="rounded-3xl border bg-card p-3">
          <div className="mb-2 flex items-center justify-between">
            <button
              type="button"
              aria-label={tr('Previous month')}
              disabled={month <= thisMonth}
              onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
              className="flex h-10 w-10 items-center justify-center rounded-full border disabled:opacity-30"
            >
              <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
            </button>
            <span className="font-display text-lg font-bold">{month.toLocaleDateString(loc, { month: 'long', year: 'numeric' })}</span>
            <button
              type="button"
              aria-label={tr('Next month')}
              onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
              className="flex h-10 w-10 items-center justify-center rounded-full border"
            >
              <ChevronRight className="h-4 w-4 rtl:rotate-180" />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-0.5 text-center">
            {weekdays.map((w, n) => (
              <span key={n} className="text-xs font-bold text-muted-foreground">
                {w}
              </span>
            ))}
            {Array.from({ length: first }, (_, n) => (
              <span key={`b${n}`} />
            ))}
            {Array.from({ length: days }, (_, n) => {
              const d = iso(new Date(month.getFullYear(), month.getMonth(), n + 1));
              const past = d < todayIso;
              const sel = d === e.date;
              return (
                <button
                  key={d}
                  type="button"
                  disabled={past}
                  aria-pressed={sel}
                  aria-label={longDay(d, lang)}
                  onClick={() => set({ date: d })}
                  className={cn(
                    'h-10 rounded-full text-sm font-semibold',
                    sel ? 'bg-foreground font-extrabold text-background' : past ? 'text-border' : 'hover:bg-muted',
                    d === todayIso && !sel && 'ring-1 ring-[#C49A6C]'
                  )}
                >
                  {n + 1}
                </button>
              );
            })}
          </div>
        </div>
        <TimeStepper label={tr('They arrive at')} value={e.time} lang={lang} onChange={(v) => set({ time: v })} />
        <div className="space-y-2">
          <p className="text-sm font-bold text-muted-foreground">{tr('What will you serve? Pick all that apply')}</p>
          <Chips
            choices={OCCASIONS.map((o) => ({ key: o.key, label: o.label }))}
            picked={e.occasions}
            onToggle={(k) => {
              const occasions = toggle(e.occasions, k as Occasion);
              set({ occasions, courses: defaultCourses(occasions) });
            }}
          />
        </div>
        <Button className="h-12 w-full" disabled={!e.date || !e.occasions.length} onClick={() => setStep('who')}>
          {tr('Next')}
        </Button>
      </div>
    );
  }

  if (step === 'who') {
    return (
      <div className="mx-auto max-w-xl space-y-6">
        {header(tr('Who is coming?'), tr('So every guest has something safe to eat.'))}
        <Stepper label={tr('Adults')} sub={tr('Including you')} value={e.adults} onChange={(v) => set({ adults: v })} />
        <Stepper label={tr('Children')} sub={tr('Children eat about ¾ of a portion')} value={e.children} onChange={(v) => set({ children: v })} />
        <div className="space-y-2">
          <p className="text-sm font-bold text-muted-foreground">{tr('Any allergies among them?')}</p>
          <Chips choices={ALLERGY_CHOICES} picked={e.allergies} onToggle={(k) => set((cur) => ({ allergies: toggle(cur.allergies, k) }))} />
          {family.allergies.length > 0 && <p className="text-xs text-muted-foreground">{tr('Your family’s allergies are always kept out too.')}</p>}
        </div>
        <div className="space-y-2">
          <p className="text-sm font-bold text-muted-foreground">{tr('Anything else?')}</p>
          <Chips choices={GUEST_NEEDS.map((n) => ({ key: n.key, label: n.label }))} picked={e.needs} onToggle={(k) => set((cur) => ({ needs: toggle(cur.needs, k as GuestEvent['needs'][number]) }))} />
        </div>
        <Button className="h-12 w-full" disabled={e.adults + e.children === 0} onClick={() => setStep('menu')}>
          {tr('Next')}
        </Button>
      </div>
    );
  }

  if (step === 'menu') {
    const cuisineChoices = CUISINE_CHOICES.filter((c) => candidates.some((x) => x.cuisine === c.key)).sort(
      (a, b) => Number(family.cuisines.includes(b.key)) - Number(family.cuisines.includes(a.key))
    );
    return (
      <div className="mx-auto max-w-xl space-y-6">
        {header(tr('What do you want to serve?'), tr('Pick the courses. We’ll suggest one dish each.'))}
        <Chips choices={COURSES.map((c) => ({ key: c.key, label: c.label }))} picked={e.courses} onToggle={(k) => set((cur) => ({ courses: toggle(cur.courses, k as Course) }))} />
        <div className="space-y-2">
          <p className="text-sm font-bold text-muted-foreground">{tr('Cuisine (optional)')}</p>
          <Chips choices={cuisineChoices} picked={e.cuisines} onToggle={(k) => set((cur) => ({ cuisines: toggle(cur.cuisines, k) }))} />
          <p className="text-xs text-muted-foreground">{tr('Pick none and we’ll start from the cuisines you love.')}</p>
        </div>
        <Button className="h-12 w-full" disabled={!e.courses.length} onClick={() => (setRounds({}), setStep('plan'))}>
          {tr('Make my plan')}
        </Button>
      </div>
    );
  }

  // ── Plan ──
  const loading = !menu || !recipes;
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      {header(
        tr('Your guest plan'),
        `${longDay(e.date, lang)} · ${formatTime(e.time, lang)} · ${tr('{0} adults, {1} children', [e.adults, e.children])}`
      )}
      {loading ? (
        <p className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> {tr('Choosing your menu…')}
        </p>
      ) : menu.length === 0 ? (
        <p className="rounded-3xl border border-dashed p-6 text-center text-sm text-muted-foreground">
          {tr('No recipes fit all of these answers. Try another cuisine or fewer courses.')}
        </p>
      ) : (
        <>
          <div className="space-y-3">
            {e.courses.map((course) => {
              const dishes = menu.filter((m) => m.course === course);
              const own = e.courseCuisines?.[course];
              const asked = own ? [own] : e.cuisines;
              const picker =
                !openId && changing === course ? (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setCuisineFor(course, null)}
                      className={cn('rounded-full border px-3 py-1 text-xs font-semibold', !own && 'border-foreground bg-foreground text-background')}
                    >
                      {e.cuisines.length ? tr('Same as the menu') : tr('Any cuisine')}
                    </button>
                    {cuisinesForCourse(candidates, course).map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setCuisineFor(course, c)}
                        className={cn('rounded-full border px-3 py-1 text-xs font-semibold', own === c && 'border-foreground bg-foreground text-background')}
                      >
                        {tr(c)}
                      </button>
                    ))}
                  </div>
                ) : null;
              const changeButton = !openId && (
                <button type="button" onClick={() => setChanging(changing === course ? null : course)} className="text-xs font-semibold text-muted-foreground underline-offset-2 hover:underline">
                  {tr('Change cuisine')}
                </button>
              );
              if (!dishes.length)
                return (
                  <div key={course} className="rounded-2xl border border-dashed p-3 text-sm">
                    <span className="font-extrabold text-brand-sage">{tr(COURSE_LABEL[course])}</span>
                    <p className="text-muted-foreground">
                      {asked.length
                        ? tr('No {0} dish for this course in Firdam yet. Pick another cuisine for it.', [asked.map((c) => tr(c)).join(', ')])
                        : tr('No dish fits this course yet.')}
                    </p>
                    {changeButton}
                    {picker}
                  </div>
                );
              return dishes.map((m, n) => {
                const r = byKey.get(m.key);
                const cuisine = m.cuisine ?? r?.cuisine ?? null;
                return (
                  <div key={`${m.key}-${n}`} className="flex gap-3 rounded-2xl border bg-card p-3">
                    <Link href={`/dashboard/recipes/${m.key}`} className="shrink-0">
                      <MealImage src={r?.image ?? ''} alt={trn(m.name)} category={r?.mealType ?? 'dinner'} className="h-20 w-20 rounded-xl object-cover" />
                    </Link>
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="text-xs font-extrabold text-brand-sage">
                        {tr(COURSE_LABEL[m.course])}
                        {cuisine ? ` · ${tr(cuisine)}` : ''}
                      </span>
                      <Link href={`/dashboard/recipes/${m.key}`} className="text-sm font-bold leading-tight hover:text-primary">
                        {trn(m.name)}
                      </Link>
                      {m.note && <span className="text-xs text-muted-foreground">{tr(m.note)}</span>}
                      {!openId && n === 0 && (
                        <span className="flex flex-wrap gap-x-3">
                          <button
                            type="button"
                            onClick={() => setRounds({ ...rounds, [m.course]: (rounds[m.course] ?? 0) + 1 })}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground"
                          >
                            <RefreshCw className="h-3 w-3" /> {tr('Another idea')}
                          </button>
                          {changeButton}
                        </span>
                      )}
                      {n === 0 && picker}
                    </div>
                  </div>
                );
              });
            })}
          </div>
          {(allergies.length > 0 || e.children > 0) && (
            <p className="rounded-2xl bg-[#E3EDE6] px-4 py-3 text-sm text-[#3B2A24]">
              {allergies.length > 0 && (
                <>
                  <b className="text-brand-sage">{tr('Safe for:')}</b> {tr('free from {0}.', [allergies.map((a) => tr(a).toLowerCase()).join(', ')])}{' '}
                </>
              )}
              {e.children > 0 && tr('Children get smaller portions; keep their plates mild.')}
            </p>
          )}
          <div className="space-y-3 rounded-3xl border bg-card p-4">
            <p className="font-bold">{tr('Your plan')}</p>
            {plan.map((s, n) => {
              const late = isLate(s);
              const day = s.at.slice(0, 10);
              const when = day === e.date ? formatTime(s.at.slice(11), lang) : `${longDay(day, lang)}, ${formatTime(s.at.slice(11), lang)}`;
              const what =
                s.kind === 'shop'
                  ? s.count
                    ? tr('Shop: {0} things for {1} people', [s.count, e.adults + e.children])
                    : tr('Check you have everything')
                  : s.kind === 'arrive'
                    ? e.occasions.length === 1 && e.occasions[0] === 'brunch' ? tr('Brunch is served') : tr('Guests arrive')
                    : `${s.label} · ${trn(s.dishName ?? '')} (${tr('{0} min', [s.minutes])})`;
              return (
                <div key={n} className="flex gap-3 text-sm">
                  <span className={cn('w-36 shrink-0 font-bold', s.kind === 'arrive' && 'text-[#7A3229]')}>{when}</span>
                  <span className="flex-1">
                    {what}
                    {late && <span className="block text-xs font-semibold text-[#7A3229]">{tr('This time has passed: do it as soon as you can.')}</span>}
                  </span>
                </div>
              );
            })}
          </div>
          {openId ? (
            shortfalls.length > 0 && (
              <Button variant="outline" className="h-12 w-full" disabled={saving} onClick={addToShopping}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {tr('Add {0} things to Shopping', [shortfalls.length])}
              </Button>
            )
          ) : (
            <Button className="h-12 w-full" disabled={saving} onClick={save}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {shortfalls.length ? tr('Save and add {0} things to Shopping', [shortfalls.length]) : tr('Save my guest plan')}
            </Button>
          )}
          {openId && (
            <button type="button" onClick={remove} className="w-full text-center text-sm font-semibold text-muted-foreground hover:text-[#7A3229]">
              {tr('Delete this guest plan')}
            </button>
          )}
        </>
      )}
    </div>
  );
}
