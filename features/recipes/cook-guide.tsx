'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Check, Loader2, Plus, RefreshCw, ShoppingCart, X } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { MealImage } from '@/features/meals/meal-image';
import { Chips } from '@/features/kitchen-setup/kitchen-setup';
import { CUISINE_CHOICES, dislikedIngredient } from '@/features/kitchen-setup/setup-core';
import {
  GUIDE_MEALS,
  GUIDE_MEAL_LABEL,
  HAVE_CHOICES,
  assumedStaple,
  countUses,
  guideMealOf,
  isBrunch,
  pickIdeas,
  type GuideAnswers,
  type GuideCandidate,
  type GuideMeal,
} from '@/features/kitchen-setup/cook-guide';
import { fetchRecipeNeeds, formatDuration, totalMinutes, type RecipeNeeds, type RecipeSummary } from '@/features/recipes/recipe-api';
import { parseHaveList } from '@/features/recipes/pantry-match';
import { addAmountsToShopping } from '@/features/recipes/recipe-actions';
import { checkNeeds, type PantryLike, type RecipeCheck } from '@/lib/pantry/engine';
import { formatAmount, isBasic, matchScore } from '@/lib/pantry/units';
import { useHousehold } from '@/lib/pantry/portions';
import { sameFood } from '@/supabase/functions/_shared/kitchen-items';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import type { PantryItem } from '@/types/database';
import { tr, trn } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { CuisinePicker } from '@/features/kitchen-setup/cuisine-picker';

type Step = 'meals' | 'have' | 'cuisines' | 'ideas';
const STEPS: Step[] = ['meals', 'have', 'cuisines', 'ideas'];

/**
 * "Cook with what I have", one question at a time: which meals, what you have (or skip),
 * which cuisines (or skip), then 3 ideas per meal. `recipes` are already safe for the
 * family's allergies and diets. The app has the same screens (cook-guide).
 */
export function CookGuide({ recipes }: { recipes: RecipeSummary[] }) {
  const { household } = useHousehold();
  const [step, setStep] = useState<Step>('meals');
  // Matching every recipe against what you have is slow: only once you've finished choosing, not on each tap.
  const matching = step === 'cuisines' || step === 'ideas';
  const [meals, setMeals] = useState<GuideMeal[]>([]);
  const [have, setHave] = useState<string[]>([]);
  const [typed, setTyped] = useState('');
  const [usePantry, setUsePantry] = useState(true);
  const [cuisines, setCuisines] = useState<string[]>([]);
  const [round, setRound] = useState<Record<string, number>>({});
  const [needs, setNeeds] = useState<Map<string, RecipeNeeds> | null>(null);
  const [pantry, setPantry] = useState<PantryItem[]>([]);
  const [usual, setUsual] = useState<string[]>([]);
  const [dislikes, setDislikes] = useState<string[]>([]);
  const [adding, setAdding] = useState<string | null>(null);

  useEffect(() => {
    const db = createSupabaseBrowserClient();
    fetchRecipeNeeds().then(setNeeds);
    db.from('pantry_items').select('*').then(({ data }) => setPantry((data ?? []) as PantryItem[]));
    db.from('meal_preferences')
      .select('cuisine_preferences')
      .maybeSingle()
      .then(({ data }) => setUsual(Array.from(new Set(Object.values((data?.cuisine_preferences ?? {}) as Record<string, string[]>).flat()))));
    db.from('kitchen_profiles')
      .select('dislikes')
      .maybeSingle()
      .then(({ data }) => setDislikes(((data as { dislikes?: string[] } | null)?.dislikes ?? []) as string[]));
  }, []);

  const portions = household?.portions ?? 4;
  const pantryOn = usePantry && pantry.length > 0;
  const answeredHave = have.length > 0 || pantryOn;

  // Typed foods count as "you have some": amounts aren't known.
  const stock: PantryLike[] = useMemo(
    () => [...(pantryOn ? (pantry as PantryLike[]) : []), ...have.map((name, i) => ({ id: `have-${i}`, name, quantity: 1, unit: 'Pack' }))],
    [pantryOn, pantry, have]
  );

  const expiring = useMemo(() => {
    const soon = Date.now() + 4 * 24 * 3600 * 1000;
    return pantry.filter((p) => p.expiration_date && new Date(p.expiration_date).getTime() <= soon);
  }, [pantry]);

  // Every safe recipe as a candidate, with its pantry check when "what I have" was answered.
  const { candidates, checks } = useMemo(() => {
    const checks = new Map<string, RecipeCheck>();
    const candidates: GuideCandidate[] = [];
    if (!needs) return { candidates, checks };
    const named = [...have, ...(pantryOn ? pantry.map((p) => p.name) : [])];
    for (const r of recipes) {
      const n = needs.get(r.key);
      const names = n?.ingredients.map((i) => i.name) ?? [];
      if (dislikes.length && dislikedIngredient(names, dislikes)) continue;
      const c: GuideCandidate = {
        key: r.key,
        name: r.name,
        meal: guideMealOf(r.mealTypeName ?? r.mealType, r.dessert),
        brunch: isBrunch(r.mealTypeName ?? r.mealType, [], totalMinutes(r)),
        cuisine: r.cuisine,
        minutes: totalMinutes(r),
      };
      if (answeredHave && matching && n && n.ingredients.length) {
        const check = checkNeeds(n.ingredients, stock, { factor: portions / (n.servings || portions) });
        checks.set(r.key, check);
        c.toBuy = check.lines.filter((l) => (l.status === 'missing' || l.status === 'short') && !isBasic(l.need.name) && !assumedStaple(l.need.name)).length;
        c.uses = countUses(names, named, sameFood);
        c.usesExpiring = expiring.some((e) => names.some((i) => matchScore(e.name, i) >= 2));
      }
      candidates.push(c);
    }
    return { candidates, checks };
  }, [needs, recipes, dislikes, answeredHave, matching, stock, have, pantryOn, pantry, portions, expiring]);

  const answers: GuideAnswers = { meals, have: answeredHave ? [...have, ...(pantryOn ? ['pantry'] : [])] : [], cuisines, usualCuisines: usual };
  const byId = useMemo(() => new Map(recipes.map((r) => [r.key, r])), [recipes]);

  // Cuisines that have recipes for the meals picked, the family's own first.
  const cuisineChoices = useMemo(() => {
    const count = new Map<string, number>();
    for (const c of candidates) if (c.cuisine && c.meal && meals.includes(c.meal)) count.set(c.cuisine, (count.get(c.cuisine) ?? 0) + 1);
    const order = CUISINE_CHOICES.map((c) => c.key);
    return Array.from(count.keys())
      .sort((a, b) => Number(usual.includes(b)) - Number(usual.includes(a)) || (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99))
      .map((c) => ({ key: c, label: c }));
  }, [candidates, meals, usual]);

  const i = STEPS.indexOf(step);
  const back = () => setStep(STEPS[Math.max(0, i - 1)]);
  const toggle = (list: string[], k: string) => (list.includes(k) ? list.filter((x) => x !== k) : [...list, k]);
  const addTyped = () => {
    const items = parseHaveList(typed);
    if (items.length) setHave((cur) => Array.from(new Set([...cur, ...items])));
    setTyped('');
  };

  const toShopping = async (key: string, name: string) => {
    const check = checks.get(key);
    if (!check) return;
    setAdding(key);
    try {
      const n = await addAmountsToShopping(check.lines.filter((l) => l.shortfall && !isBasic(l.need.name) && !assumedStaple(l.need.name)).map((l) => l.shortfall!), `For ${name}`);
      toast.success(tr('Added {0} item{1} to Shopping', [n, n === 1 ? '' : 's']));
    } catch {
      toast.error(tr('Could not add to your shopping list'));
    } finally {
      setAdding(null);
    }
  };

  const header = (title: string, sub: string, skip?: () => void) => (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        {i > 0 && (
          <button type="button" onClick={back} aria-label={tr('Back')} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border bg-card">
            <ArrowLeft className="h-5 w-5 rtl:rotate-180" />
          </button>
        )}
        <div className="flex flex-1 gap-1" aria-label={tr('Step {0} of {1}', [i + 1, STEPS.length])}>
          {STEPS.map((s, n) => (
            <span key={s} className={cn('h-1 flex-1 rounded-full', n <= i ? 'bg-foreground' : 'bg-border')} />
          ))}
        </div>
        {skip && (
          <button type="button" onClick={skip} className="text-sm font-semibold text-muted-foreground">
            {tr('Skip')}
          </button>
        )}
      </div>
      <div>
        <h2 className="font-display text-2xl font-semibold text-foreground">{tr(title)}</h2>
        <p className="text-sm text-muted-foreground">{tr(sub)}</p>
      </div>
    </div>
  );

  if (step === 'meals') {
    return (
      <div className="mx-auto max-w-xl space-y-6">
        {header('What are you cooking for?', 'Pick as many as you like.')}
        <Chips choices={GUIDE_MEALS.map((m) => ({ key: m, label: GUIDE_MEAL_LABEL[m] }))} picked={meals} onToggle={(k) => setMeals(toggle(meals, k) as GuideMeal[])} />
        <Button className="h-12 w-full" disabled={!meals.length} onClick={() => setStep('have')}>
          {tr('Next')}
        </Button>
      </div>
    );
  }

  if (step === 'have') {
    return (
      <div className="mx-auto max-w-xl space-y-6">
        {header('What do you have?', 'Tap what’s in your kitchen, or skip to see ideas anyway.', () => {
          setHave([]);
          setUsePantry(false);
          setStep('cuisines');
        })}
        {pantry.length > 0 && (
          <button
            type="button"
            aria-pressed={usePantry}
            onClick={() => setUsePantry((v) => !v)}
            className={cn('flex w-full items-center gap-3 rounded-2xl border p-4 text-left', usePantry ? 'border-foreground' : 'bg-card')}
          >
            <span className={cn('flex h-6 w-6 items-center justify-center rounded-full border', usePantry && 'border-foreground bg-foreground text-background')}>
              {usePantry && <Check className="h-4 w-4" />}
            </span>
            <span className="font-semibold">{tr('Use the {0} items in my pantry', [pantry.length])}</span>
          </button>
        )}
        <Chips choices={HAVE_CHOICES.map((h) => ({ key: h, label: h }))} picked={have} onToggle={(k) => setHave(toggle(have, k))} />
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            addTyped();
          }}
        >
          <Input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={tr('Something else? e.g. okra, halloumi')} aria-label={tr('Ingredients you have')} />
          <Button type="submit" variant="outline" className="shrink-0" disabled={!typed.trim()}>
            <Plus className="mr-1 h-4 w-4" /> {tr('Add')}
          </Button>
        </form>
        {have.filter((h) => !(HAVE_CHOICES as readonly string[]).includes(h)).length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {have
              .filter((h) => !(HAVE_CHOICES as readonly string[]).includes(h))
              .map((x) => (
                <span key={x} className="inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1.5 text-sm">
                  {trn(x)}
                  <button type="button" onClick={() => setHave(have.filter((h) => h !== x))} aria-label={tr('Remove {0}', [x])}>
                    <X className="h-3.5 w-3.5" />
                  </button>
                </span>
              ))}
          </div>
        )}
        <Button className="h-12 w-full" disabled={!answeredHave} onClick={() => setStep('cuisines')}>
          {tr('Next')}
        </Button>
      </div>
    );
  }

  if (step === 'cuisines') {
    return (
      <div className="mx-auto max-w-xl space-y-6">
        {header('Any cuisine in mind?', 'Pick as many as you like, or skip for your usual ones.', () => {
          setCuisines([]);
          setStep('ideas');
        })}
        {!needs ? (
          <Loader2 className="mx-auto h-5 w-5 animate-spin text-muted-foreground" aria-label={tr('Loading')} />
        ) : (
          <CuisinePicker options={cuisineChoices} picked={cuisines} onToggle={(k) => setCuisines(toggle(cuisines, k))} />
        )}
        <Button className="h-12 w-full" disabled={!cuisines.length} onClick={() => setStep('ideas')}>
          {tr('Show my ideas')}
        </Button>
      </div>
    );
  }

  // Ideas: 3 per meal.
  return (
    <div className="mx-auto max-w-5xl space-y-8">
      {header('Your ideas', answeredHave ? 'Using what you have, safe for your family.' : 'Safe for your family.')}
      {!needs ? (
        <p className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> {tr('Checking recipes…')}
        </p>
      ) : (
        meals.map((meal) => {
          const list = pickIdeas(candidates, { ...answers, meals: [meal] }, round[meal] ?? 0)[meal] ?? [];
          return (
            <section key={meal} className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-display text-lg font-semibold text-foreground">{tr(GUIDE_MEAL_LABEL[meal])}</h3>
                {list.length > 0 && (
                  <Button variant="ghost" size="sm" onClick={() => setRound({ ...round, [meal]: (round[meal] ?? 0) + 1 })}>
                    <RefreshCw className="mr-2 h-4 w-4" /> {tr('Show 3 others')}
                  </Button>
                )}
              </div>
              {list.length === 0 ? (
                <p className="rounded-2xl border border-dashed p-5 text-sm text-muted-foreground">
                  {answeredHave
                    ? tr('Nothing fits what you have for this meal yet. Add a main food like chicken, eggs or lentils, or pick fewer cuisines.')
                    : tr('No recipes for this meal in the cuisines you picked. Try other cuisines.')}
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  {list.map((c) => {
                    const r = byId.get(c.key)!;
                    const check = checks.get(c.key);
                    const gaps = check?.lines.filter((l) => (l.status === 'missing' || l.status === 'short') && !isBasic(l.need.name) && !assumedStaple(l.need.name)) ?? [];
                    return (
                      <div key={c.key} className="flex flex-col overflow-hidden rounded-2xl border bg-card">
                        <Link href={`/dashboard/recipes/${r.key}`}>
                          <MealImage src={r.image} alt={trn(r.name)} category={r.mealType} className="h-36 w-full object-cover" />
                        </Link>
                        <div className="flex flex-1 flex-col gap-2 p-4">
                          <Link href={`/dashboard/recipes/${r.key}`} className="font-semibold text-foreground hover:text-primary">
                            {trn(r.name)}
                          </Link>
                          <p className="text-xs text-muted-foreground">{[r.cuisine && tr(r.cuisine), formatDuration(totalMinutes(r))].filter(Boolean).join(' · ')}</p>
                          {check &&
                            (gaps.length === 0 ? (
                              <p className="inline-flex w-fit items-center gap-1 rounded-full bg-brand-sage/15 px-2.5 py-1 text-xs font-medium text-brand-sage">
                                <Check className="h-3 w-3" /> {tr('You have everything')}
                              </p>
                            ) : (
                              <p className="text-xs text-muted-foreground">
                                <span className="font-medium text-foreground">{tr('To buy:')}</span>{' '}
                                {gaps
                                  .map((g) => `${g.shortfall?.quantity != null ? formatAmount(g.shortfall.quantity, g.shortfall.unit) + ' ' : ''}${trn(g.need.name)}`)
                                  .join(', ')}
                              </p>
                            ))}
                          {c.usesExpiring && <p className="text-xs font-medium text-amber-700 dark:text-amber-400">{tr('Uses food expiring soon')}</p>}
                          {gaps.length > 0 && (
                            <Button variant="outline" size="sm" className="mt-auto w-fit" disabled={adding === c.key} onClick={() => toShopping(c.key, r.name)}>
                              {adding === c.key ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ShoppingCart className="mr-2 h-4 w-4" />}
                              {tr('Add missing to Shopping')}
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })
      )}
      <Button variant="outline" onClick={() => setStep('meals')}>
        {tr('Change my answers')}
      </Button>
    </div>
  );
}
