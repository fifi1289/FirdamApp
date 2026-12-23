'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Check, ExternalLink, Loader2, Minus, Plus, ShoppingCart } from 'lucide-react';
import { toast } from 'sonner';

import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import { useCurrency } from '@/features/budget/budget-config';
import { AFFILIATE_NOTE, amazonToolUrl } from '@/features/groceries/shop-links';
import { guessCategory } from '@/features/groceries/grocery-utils';
import { getPlanPantrySummary } from '@/features/meals/pantry-check';
import { loadLibraryRecipes, minutesOf, type RecipeRow } from '@/features/meals/meal-plan-generator';
import { ramadanFlags, type RamadanFlags } from '@/features/ramadan/ramadan-plan';
import { BRING, BRING_TO_BUY, bringAsPlan, bringPool, bringStart, type BringKind } from '@/features/ramadan/ramadan-guests';
import { RAMADAN_CATEGORIES, ramadanPhoto } from '@/features/ramadan/ramadan-shopping';
import { SetupGlyph } from '@/features/ramadan/ramadan-setup-card';
import { useRecipeTranslationsVersion } from '@/features/recipes/recipe-i18n';
import { format12h } from '@/lib/prayer/prayer';
import type { PantryItem } from '@/types/database';
import { tr, trn } from '@/lib/i18n';

type Mode = 'host' | 'invited' | null;
const todayIso = () => {
  const t = new Date();
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
};

/** Iftar guests: we're hosting (the Guests planner, set to iftar), or we're invited (what to bring). */
export function RamadanGuests() {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  useRecipeTranslationsVersion();
  const { currency } = useCurrency();
  const [mode, setMode] = useState<Mode>(null);
  const [kind, setKind] = useState<BringKind>('dessert');
  const [people, setPeople] = useState(10);
  const [leave, setLeave] = useState('17:00');
  const [date, setDate] = useState(todayIso());
  const [recipes, setRecipes] = useState<RecipeRow[] | null>(null);
  const [flags, setFlags] = useState<RamadanFlags | null>(null);
  const [family, setFamily] = useState({ allergies: [] as string[], diets: [] as string[], cuisines: [] as string[] });
  const [pantry, setPantry] = useState<PantryItem[]>([]);
  const [adding, setAdding] = useState<string | null>(null);

  useEffect(() => {
    if (mode !== 'invited' || recipes) return;
    loadLibraryRecipes().then(setRecipes).catch(() => setRecipes([]));
    const rpc = supabase.rpc as unknown as (fn: string) => Promise<{ data: unknown }>;
    rpc.call(supabase, 'ramadan_recipe_flags').then(({ data }) => setFlags(ramadanFlags((data ?? []) as Parameters<typeof ramadanFlags>[0])));
    supabase
      .from('meal_preferences')
      .select('allergies, dietary_preferences, cuisine_preferences')
      .maybeSingle()
      .then(({ data }: { data: { allergies?: string[] | null; dietary_preferences?: string[] | null; cuisine_preferences?: unknown } | null }) =>
        setFamily({
          allergies: data?.allergies ?? [],
          diets: data?.dietary_preferences ?? [],
          cuisines: Array.from(new Set(Object.values((data?.cuisine_preferences ?? {}) as Record<string, string[]>).flat())),
        })
      );
    supabase
      .from('pantry_items')
      .select('*')
      .then(({ data }: { data: PantryItem[] | null }) => setPantry(data ?? []));
  }, [mode, recipes, supabase]);

  const ideas = useMemo(() => (recipes && flags ? bringPool(kind, recipes, flags, family).slice(0, 6) : []), [kind, recipes, flags, family]);
  const toBuy = useMemo(
    () =>
      RAMADAN_CATEGORIES.flatMap((c) => c.items)
        .filter((i) => BRING_TO_BUY.includes(i.name))
        .map((i) => ({ ...i, image: ramadanPhoto(i), ...amazonToolUrl(i.query, currency) })),
    [currency]
  );

  const addToShopping = async (r: RecipeRow) => {
    setAdding(r.id);
    try {
      const summary = getPlanPantrySummary(bringAsPlan(r, people, date), pantry);
      const { data: lists } = await supabase.from('grocery_lists').select('id').order('created_at', { ascending: true }).limit(1);
      let listId = lists?.[0]?.id as string | undefined;
      if (!listId) {
        const { data: created, error } = await supabase.from('grocery_lists').insert({ name: 'Weekly groceries' }).select('id').single();
        if (error) throw error;
        listId = created.id;
      }
      const { data: existing } = await supabase.from('grocery_items').select('name').eq('list_id', listId!).eq('checked', false);
      const already = new Set((existing ?? []).map((i: { name: string }) => i.name.trim().toLowerCase()));
      const rows = summary.missingIngredients
        .filter((m) => !already.has(m.name.trim().toLowerCase()))
        .map((m) => ({
          list_id: listId!,
          name: m.name,
          quantity: m.missingQuantity > 0 ? Math.round(m.missingQuantity * 100) / 100 : null,
          unit: m.missingUnit || null,
          category: guessCategory(m.name),
          from_meal_plan: true,
          note: tr('To bring to iftar'),
        }));
      if (!rows.length) {
        toast.success(tr('Nothing to add'), { description: tr('Your pantry and list already cover it.') });
        return;
      }
      const { error } = await supabase.from('grocery_items').insert(rows);
      if (error) throw error;
      toast.success(tr('Added {0} item{1} to Shopping', [rows.length, rows.length === 1 ? '' : 's']));
    } catch (e) {
      toast.error(tr('Could not update the list'), { description: e instanceof Error ? e.message : undefined });
    } finally {
      setAdding(null);
    }
  };

  const big = (on: boolean) =>
    cn('relative flex flex-col items-center gap-2 rounded-2xl border-2 bg-card p-4 text-center transition-colors', on ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/40');

  return (
    <AppShell>
      <Link href="/dashboard/ramadan" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> {tr('Ramadan')}
      </Link>
      <PageHeader title={tr('Iftar guests')} description={tr('Hosting iftar, or invited and bringing something.')} />

      <div className="mb-6 grid grid-cols-2 gap-3">
        <Link href="/dashboard/kitchen/guests?occasion=iftar" className={big(false)}>
          <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
            <SetupGlyph icon="plate" size={28} />
          </span>
          <span className="font-bold">{tr("We're hosting")}</span>
          <span className="text-xs text-muted-foreground">{tr('A menu and the timing for the evening')}</span>
        </Link>
        <button type="button" aria-pressed={mode === 'invited'} onClick={() => setMode('invited')} className={big(mode === 'invited')}>
          <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
            <SetupGlyph icon="gift" size={28} />
          </span>
          <span className="font-bold">{tr("We're invited")}</span>
          <span className="text-xs text-muted-foreground">{tr('What to bring, and when to start')}</span>
        </button>
      </div>

      {mode === 'invited' && (
        <div className="space-y-6">
          <section className="space-y-3">
            <h2 className="font-semibold">{tr('What will you bring?')}</h2>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {BRING.map((b) => (
                <button key={b.key} type="button" aria-pressed={kind === b.key} onClick={() => setKind(b.key)} className={big(kind === b.key)}>
                  <span className={cn('inline-flex h-12 w-12 items-center justify-center rounded-full', kind === b.key ? 'bg-primary text-primary-foreground' : 'bg-muted')}>
                    <SetupGlyph icon={b.icon} />
                  </span>
                  <span className="text-sm font-semibold leading-tight">{tr(b.label)}</span>
                  {kind === b.key && (
                    <span className="absolute end-2 top-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground">
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  )}
                </button>
              ))}
            </div>
          </section>

          {kind !== 'buy' && (
            <section className="grid gap-3 sm:grid-cols-3">
              <div className="flex items-center gap-3 rounded-2xl border-2 border-border bg-card p-3">
                <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-muted">
                  <SetupGlyph icon="bowlBig" />
                </span>
                <span className="flex-1 text-sm font-semibold">{tr('People at the iftar')}</span>
                <Button type="button" variant="outline" size="icon" aria-label={tr('Fewer')} disabled={people <= 2} onClick={() => setPeople(people - 1)}>
                  <Minus className="h-4 w-4" />
                </Button>
                <span className="w-7 text-center text-lg font-bold tabular-nums">{people}</span>
                <Button type="button" variant="outline" size="icon" aria-label={tr('More')} disabled={people >= 60} onClick={() => setPeople(people + 1)}>
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
              <label className="flex items-center gap-3 rounded-2xl border-2 border-border bg-card p-3">
                <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-muted">
                  <SetupGlyph icon="alarm" />
                </span>
                <span className="flex-1 text-sm font-semibold">{tr('We leave at')}</span>
                <Input type="time" value={leave} onChange={(e) => setLeave(e.target.value || '17:00')} className="w-28" />
              </label>
              <label className="flex items-center gap-3 rounded-2xl border-2 border-border bg-card p-3">
                <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-muted">
                  <SetupGlyph icon="calendar" />
                </span>
                <span className="flex-1 text-sm font-semibold">{tr('On')}</span>
                <Input type="date" value={date} onChange={(e) => setDate(e.target.value || todayIso())} className="w-40" />
              </label>
            </section>
          )}

          {kind === 'buy' ? (
            <section className="space-y-3">
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {toBuy.map((i) => (
                  <li key={i.name}>
                    <a href={i.url} target="_blank" rel="sponsored noopener noreferrer" className="block overflow-hidden rounded-2xl border bg-card text-center hover:shadow-md">
                      <span className="relative block aspect-square">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={i.image} alt="" loading="lazy" className="h-full w-full object-cover" />
                        <span className="absolute bottom-2 end-2 inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/90 shadow-sm">
                          <ExternalLink className="h-4 w-4" />
                        </span>
                      </span>
                      <span className="block px-2 py-2 text-sm font-semibold">{tr(i.name)}</span>
                    </a>
                  </li>
                ))}
              </ul>
              {toBuy.some((i) => i.affiliate) && <p className="text-xs text-muted-foreground">{trn(AFFILIATE_NOTE)}</p>}
            </section>
          ) : !recipes || !flags ? (
            <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> {tr('Finding ideas…')}
            </div>
          ) : (
            <section className="space-y-3">
              <h2 className="font-semibold">{tr('Ideas that travel well')}</h2>
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {ideas.map((r) => (
                  <li key={r.id}>
                    <Card className="h-full overflow-hidden">
                      <Link href={`/dashboard/recipes/c-${r.id}`} className="block">
                        {r.image_path ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={r.image_path} alt="" loading="lazy" className="aspect-[4/3] w-full object-cover" />
                        ) : (
                          <span className="block aspect-[4/3] w-full bg-muted" />
                        )}
                      </Link>
                      <CardContent className="space-y-2 p-4">
                        <Link href={`/dashboard/recipes/c-${r.id}`} className="block font-semibold hover:text-primary">
                          {trn(r.name)}
                        </Link>
                        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                          <SetupGlyph icon="alarm" size={15} /> {tr('Start at {0}', [format12h(bringStart(leave, r, people))])} · {tr('{0} min', [minutesOf(r)])}
                        </p>
                        <Button type="button" variant="outline" size="sm" disabled={adding === r.id} onClick={() => addToShopping(r)}>
                          <ShoppingCart className="me-2 h-4 w-4" /> {tr('Add to Shopping')}
                        </Button>
                      </CardContent>
                    </Card>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </AppShell>
  );
}
