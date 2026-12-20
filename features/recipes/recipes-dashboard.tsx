'use client';

import { useSetupGate } from '@/features/kitchen-setup/use-setup-gate';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChefHat, Clock, Flame, Heart, Loader2, Plus, Search, ShieldCheck, Users } from 'lucide-react';
import { toast } from 'sonner';

import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Checkbox } from '@/components/ui/checkbox';
import { MealImage } from '@/features/meals/meal-image';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { ALLERGEN_RULES, conflictsWithAllergies, fitsDiet } from '@/lib/recipes/allergens';
import { cn } from '@/lib/utils';
import { usePlan } from '@/lib/plan/plan';
import { UpgradeDialog } from '@/components/plan/upgrade-prompt';
import {
  fetchAllRecipes,
  fetchRecipeFacts,
  formatDuration,
  type RecipeFacts,
  totalMinutes,
  type MealTypeKey,
  type RecipeSummary,
} from '@/features/recipes/recipe-api';
import { useRecipeFavorites } from '@/features/recipes/use-favorites';
import { RecipeFormDialog } from '@/features/recipes/recipe-form-dialog';
import { CookWithWhatIHave } from '@/features/recipes/cook-with-what-i-have';
import { sameAllergy } from '@/lib/recipes/allergens';
import { tr, trn } from '@/lib/i18n';
import { sameFood } from '@/supabase/functions/_shared/kitchen-items';

type Tab = 'all' | 'cook' | 'favorites' | 'mine';

const MEAL_FILTERS: { value: MealTypeKey | 'all' | 'dessert'; label: string }[] = [
  { value: 'all', label: 'Any meal' },
  { value: 'breakfast', label: 'Breakfast' },
  { value: 'lunch', label: 'Lunch' },
  { value: 'dinner', label: 'Dinner' },
  { value: 'snack', label: 'Snacks' },
  { value: 'dessert', label: 'Desserts' },
];

const DIET_FILTERS = ['Vegetarian', 'Vegan', 'Pescatarian', 'Gluten-free', 'Dairy-free', 'High-protein', 'Low-carb', 'Low-sugar', 'Low-sodium', 'Low-cholesterol', 'Kid-friendly'];

const TIME_FILTERS = [
  { value: 'any', label: 'Any time' },
  { value: '20', label: 'Under 20 min' },
  { value: '30', label: 'Under 30 min' },
  { value: '60', label: 'Under 1 hour' },
];

const DIFFICULTY_STYLE: Record<string, string> = {
  Easy: 'bg-brand-sage/15 text-brand-sage',
  Medium: 'bg-warning/20 text-[#7a5a30] dark:text-warning',
  Hard: 'bg-destructive/10 text-destructive',
};

export function RecipeCard({
  recipe,
  favorite,
  onToggleFavorite,
}: {
  recipe: RecipeSummary;
  favorite: boolean;
  onToggleFavorite: () => void;
}) {
  const mins = totalMinutes(recipe);
  return (
    <Card className="group overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <Link href={`/dashboard/recipes/${recipe.key}`} className="block">
        <div className="relative aspect-[4/3] overflow-hidden bg-muted">
          <MealImage
            src={recipe.image}
            alt={trn(recipe.name)}
            category={recipe.mealType}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
          <span
            className={cn(
              'absolute left-3 top-3 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide backdrop-blur',
              DIFFICULTY_STYLE[recipe.difficulty]
            )}
          >
            {trn(recipe.difficulty)}
          </span>
          {recipe.source !== 'catalog' && (
            <span className="absolute bottom-3 left-3 rounded-full bg-card/90 px-2 py-0.5 text-[10px] font-medium text-foreground backdrop-blur">
              {recipe.source === 'mine' ? tr('Your recipe') : tr('By {0}', [recipe.author ?? 'a Firdam family'])}
            </span>
          )}
        </div>
      </Link>
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-2">
          <Link href={`/dashboard/recipes/${recipe.key}`} className="min-w-0">
            <h3 className="line-clamp-1 font-semibold text-foreground group-hover:text-primary">{trn(recipe.name)}</h3>
            <p className="text-xs text-muted-foreground">
              {[recipe.cuisine, recipe.mealType.charAt(0).toUpperCase() + recipe.mealType.slice(1)]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </Link>
          <button
            type="button"
            onClick={onToggleFavorite}
            aria-label={favorite ? tr('Remove from favourites') : tr('Save to favourites')}
            className="shrink-0 rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted"
          >
            <Heart className={cn('h-4 w-4', favorite && 'fill-destructive text-destructive')} />
          </button>
        </div>
        {recipe.description && (
          <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{tr(recipe.description)}</p>
        )}
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {mins > 0 && (
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              {formatDuration(mins)}
            </span>
          )}
          <span className="inline-flex items-center gap-1">
            <Users className="h-3.5 w-3.5" />
            {tr('Serves')} {trn(recipe.servings)}
          </span>
          {recipe.calories != null && (
            <span className="inline-flex items-center gap-1">
              <Flame className="h-3.5 w-3.5" />
              {trn(recipe.calories)} {tr('kcal')}
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

/** Recipes shown per page; "Show more" adds the next page. */
const PAGE_SIZE = 48;

export function RecipesDashboard() {
  useSetupGate();
  const router = useRouter();
  const [recipes, setRecipes] = useState<RecipeSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>('all');
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('tab') === 'cook') setTab('cook');
  }, []);
  const [query, setQuery] = useState('');
  const [meal, setMeal] = useState<MealTypeKey | 'all' | 'dessert'>('all');
  const [cuisine, setCuisine] = useState('all');
  const [time, setTime] = useState('any');
  const [freeFrom, setFreeFrom] = useState<string[]>([]);
  const [diet, setDiet] = useState('any');
  // ?use=Tomatoes (from the pantry's "Use soon"): only recipes that use that food.
  const [food, setFood] = useState<string | null>(null);
  // &allow=Eggs&except=Yusuf: a food only some of the family avoids, shown for everyone else.
  const [setAside, setSetAside] = useState<string[]>([]);
  const [exceptNames, setExceptNames] = useState<string[]>([]);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const use = q.get('use');
    if (use) setFood(use);
    if (use && q.get('allow')) {
      setSetAside((q.get('allow') ?? '').split(',').filter(Boolean));
      setExceptNames((q.get('except') ?? '').split(',').filter(Boolean));
    }
  }, []);
  const [facts, setFacts] = useState<Map<string, RecipeFacts> | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const { favorites, toggle } = useRecipeFavorites();
  const { atLimit } = usePlan();

  useEffect(() => {
    fetchRecipeFacts()
      .then(setFacts)
      .catch((e) => {
        console.error('Failed to load recipe facts:', e instanceof Error ? e.message : e);
        setFacts(new Map());
      });
    // Start with the allergies saved in the meal planner, so unsafe recipes are hidden by default.
    createSupabaseBrowserClient()
      .from('meal_preferences')
      .select('allergies')
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        const saved = (data?.allergies ?? []) as string[];
        const allow = new URLSearchParams(window.location.search).get('use') ? (new URLSearchParams(window.location.search).get('allow') ?? '').split(',').filter(Boolean) : [];
        const kept = saved.filter((a) => !allow.some((b) => sameAllergy(a, b)));
        if (kept.length) setFreeFrom(kept);
      });
  }, []);

  useEffect(() => {
    fetchAllRecipes()
      .then(({ recipes: r }) => setRecipes(r))
      .finally(() => setLoading(false));
  }, []);

  const cuisines = useMemo(
    () => Array.from(new Set(recipes.map((r) => r.cuisine).filter(Boolean) as string[])).sort(),
    [recipes]
  );
  const myCount = recipes.filter((r) => r.source === 'mine').length;

  // Show the list a page at a time; changing a filter starts again from the top.
  const [shown, setShown] = useState(PAGE_SIZE);
  useEffect(() => setShown(PAGE_SIZE), [tab, meal, cuisine, time, query, freeFrom, diet, food]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return recipes.filter((r) => {
      if (tab === 'favorites' && !favorites.has(r.key)) return false;
      if (tab === 'mine' && r.source !== 'mine') return false;
      if (meal === 'dessert' ? !r.dessert : meal !== 'all' && (r.mealType !== meal || (meal === 'snack' && r.dessert))) return false;
      if (cuisine !== 'all' && r.cuisine !== cuisine) return false;
      if (time !== 'any' && totalMinutes(r) > Number(time)) return false;
      if (q) {
        // Every word, singular or plural, in the name, description, cuisine or ingredients.
        const hay = `${r.name} ${trn(r.name)} ${r.description ?? ''} ${r.cuisine ?? ''} ${(facts?.get(r.key)?.ingredients ?? []).join(' ')}`.toLowerCase();
        const words = q.split(/\s+/).filter(Boolean).map((w) => (w.length > 3 ? w.replace(/ies$/, 'y').replace(/(es|s)$/, '') : w));
        if (!words.every((w) => hay.includes(w))) return false;
      }
      if (food && facts !== null && !(facts.get(r.key)?.ingredients ?? []).some((i) => sameFood(food, i))) return false;
      // Allergy/diet filtering needs per-recipe ingredient facts. If a recipe's
      // facts aren't available (still loading, or the facts request failed), we
      // can't prove it's unsafe, so show it. Hiding everything when facts are
      // missing emptied the whole catalog for users with saved allergies.
      if ((freeFrom.length > 0 || diet !== 'any') && facts !== null) {
        const f = facts.get(r.key);
        if (!f || f.ingredients.length === 0) return true;
        if (conflictsWithAllergies(f.ingredients, freeFrom, f.allergens)) return false;
        if (diet !== 'any' && !fitsDiet(diet, f)) return false;
      }
      return true;
    });
  }, [recipes, tab, favorites, meal, cuisine, time, query, freeFrom, diet, facts, food]);

  // For "What can I cook?": only recipes that are safe for the chosen allergies and diet.
  // As above, a recipe without loaded facts can't be proven unsafe, so keep it.
  const safeRecipes = useMemo(() => {
    if (freeFrom.length === 0 && diet === 'any') return recipes;
    if (facts === null) return recipes;
    return recipes.filter((r) => {
      const f = facts.get(r.key);
      if (!f || f.ingredients.length === 0) return true;
      return !conflictsWithAllergies(f.ingredients, freeFrom, f.allergens) && (diet === 'any' || fitsDiet(diet, f));
    });
  }, [recipes, freeFrom, diet, facts]);

  const onToggleFavorite = async (key: string) => {
    try {
      const saved = await toggle(key);
      toast.success(saved ? tr('Saved to favourites') : tr('Removed from favourites'));
    } catch {
      toast.error(tr('Could not update favourites'));
    }
  };

  const startNew = () => {
    if (atLimit('customRecipes', myCount)) {
      setUpgradeOpen(true);
      return;
    }
    setFormOpen(true);
  };

  const tabs: { value: Tab; label: string }[] = [
    { value: 'all', label: tr('All recipes') },
    { value: 'cook', label: tr('What can I cook?') },
    { value: 'favorites', label: tr('Favourites{0}', [favorites.size ? ` (${favorites.size})` : '']) },
    { value: 'mine', label: tr('My recipes{0}', [myCount ? ` (${myCount})` : '']) },
  ];

  return (
    <AppShell>
      <PageHeader
        title={tr('Recipes')}
        description={tr('Halal recipes from around the Muslim world. Save favourites, scale servings, and add them to your meal plan in one tap.')}
      >
        <Button variant="outline" size="sm" asChild>
          <Link href="/dashboard/meals">{tr('Meal planner')}</Link>
        </Button>
        <Button size="sm" onClick={startNew}>
          <Plus className="mr-2 h-4 w-4" />
          {tr('Add your recipe')}
        </Button>
      </PageHeader>

      <div className="mb-4 flex flex-wrap gap-1 rounded-xl border border-border bg-card p-1 sm:inline-flex">
        {tabs.map((t) => (
          <button
            key={t.value}
            type="button"
            onClick={() => setTab(t.value)}
            className={cn(
              'rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors',
              tab === t.value ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {tr(t.label)}
          </button>
        ))}
      </div>

      {tab === 'cook' ? (
        loading ? null : (
          <>
            {freeFrom.length > 0 && (
              <p className="mb-3 flex items-center gap-1.5 text-xs text-muted-foreground">
                <ShieldCheck className="h-3.5 w-3.5 text-brand-sage" /> {tr('Only showing recipes free from')} {freeFrom.join(', ')}.
              </p>
            )}
            <CookWithWhatIHave recipes={safeRecipes} />
          </>
        )
      ) : (
      <>
      {food && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => setFood(null)} aria-label={tr('Show all recipes')}>
            {tr('Recipes with {0}', [trn(food).toLowerCase()])} ✕
          </Button>
          {setAside.length > 0 && exceptNames.length > 0 && (
            <p className="w-full rounded-lg bg-destructive/10 p-2.5 text-xs leading-relaxed text-destructive">
              {tr('Not for {0}, who avoids {1}: keep their portion separate. These recipes are safe for everyone else.', [exceptNames.join(tr(' and ')), setAside.map((a) => trn(a).toLowerCase()).join(tr(', '))])}
            </p>
          )}
        </div>
      )}
      <div className="mb-5 grid grid-cols-1 gap-3 md:grid-cols-[1fr_auto_auto_auto] xl:grid-cols-[1fr_auto_auto_auto_auto_auto]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tr('Search biryani, lentils, tagine…')}
            className="pl-9"
            aria-label={tr('Search recipes')}
          />
        </div>
        <Select value={meal} onValueChange={(v) => setMeal(v as MealTypeKey | 'all' | 'dessert')}>
          <SelectTrigger className="md:w-[170px]" aria-label={tr('Meal')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {MEAL_FILTERS.map((m) => (
              <SelectItem key={m.value} value={m.value}>
                {tr(m.label)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={cuisine} onValueChange={setCuisine}>
          <SelectTrigger className="md:w-[170px]" aria-label={tr('Cuisine')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{tr('Any cuisine')}</SelectItem>
            {cuisines.map((c) => (
              <SelectItem key={c} value={c}>
                {trn(c)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={time} onValueChange={setTime}>
          <SelectTrigger className="md:w-[150px]" aria-label={tr('Time')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {TIME_FILTERS.map((t) => (
              <SelectItem key={t.value} value={t.value}>
                {tr(t.label)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={diet} onValueChange={setDiet}>
          <SelectTrigger className="md:w-[160px]" aria-label={tr('Diet')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="any">{tr('Any diet')}</SelectItem>
            {DIET_FILTERS.map((d) => (
              <SelectItem key={d} value={d}>
                {trn(d)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" className={cn('justify-start md:w-[170px]', freeFrom.length > 0 && 'border-primary text-primary')}>
              <ShieldCheck className="mr-2 h-4 w-4" />
              {freeFrom.length > 0 ? tr('Free from {0}', [freeFrom.length]) : tr('Allergies')}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-64">
            <p className="mb-2 text-sm font-medium text-foreground">{tr('Hide recipes containing')}</p>
            <div className="space-y-2">
              {[...ALLERGEN_RULES.map((r) => r.name), ...freeFrom.filter((a) => !ALLERGEN_RULES.some((r) => r.name === a))].map((a) => (
                <label key={a} className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
                  <Checkbox
                    checked={freeFrom.includes(a)}
                    onCheckedChange={(v) =>
                      setFreeFrom((cur) => (v ? [...cur, a] : cur.filter((x) => x !== a)))
                    }
                  />
                  {trn(a)}
                </label>
              ))}
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              {tr('Checked against every ingredient. Always read labels on packaged foods.')}
            </p>
            {freeFrom.length > 0 && (
              <Button variant="ghost" size="sm" className="mt-2 px-0" onClick={() => setFreeFrom([])}>
                {tr('Clear')}
              </Button>
            )}
          </PopoverContent>
        </Popover>
      </div>

      {loading ? (
        <Card>
          <CardContent className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> {tr('Loading recipes…')}
          </CardContent>
        </Card>
      ) : visible.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center px-6 py-16 text-center">
            <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <ChefHat className="h-7 w-7" />
            </span>
            <h3 className="mt-5 text-lg font-semibold text-foreground">
              {tab === 'favorites'
                ? tr('No favourites yet')
                : tab === 'mine'
                  ? tr('You haven’t added a recipe yet')
                  : recipes.length === 0
                      ? tr('The recipe library is empty')
                      : tr('No recipes match')}
            </h3>
            <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">
              {tab === 'favorites'
                ? tr('Tap the heart on any recipe to keep it here.')
                : tab === 'mine'
                  ? tr('Add a family favourite. Your recipes are private: only your family sees them.')
                  : recipes.length === 0
                    ? tr('Run the database migrations to add the starter halal recipes.')
                    : tr('Try a different search or filter.')}
            </p>
            {tab === 'mine' && (
              <Button size="sm" className="mt-5" onClick={startNew}>
                <Plus className="mr-2 h-4 w-4" />
                {tr('Add your recipe')}
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <>
          <p className="mb-3 text-xs text-muted-foreground">
            {visible.length > shown ? tr('Showing {0} of {1} recipes', [shown, visible.length]) : tr('{0} recipe{1}', [visible.length, visible.length === 1 ? '' : 's'])}
          </p>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {visible.slice(0, shown).map((r) => (
              <RecipeCard
                key={r.key}
                recipe={r}
                favorite={favorites.has(r.key)}
                onToggleFavorite={() => onToggleFavorite(r.key)}
              />
            ))}
          </div>
          {visible.length > shown && (
            <div className="mt-6 flex justify-center">
              <Button variant="outline" onClick={() => setShown((n) => n + PAGE_SIZE)}>
                {tr('Show')} {Math.min(PAGE_SIZE, visible.length - shown)} {tr('more')}
              </Button>
            </div>
          )}
        </>
      )}
      </>
      )}

      <RecipeFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        onSaved={(id) => router.push(`/dashboard/recipes/u-${id}`)}
      />
      <UpgradeDialog open={upgradeOpen} onOpenChange={setUpgradeOpen} limitKey="customRecipes" />
    </AppShell>
  );
}
