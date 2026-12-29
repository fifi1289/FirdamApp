'use client';

import { useDeferredValue, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Search } from 'lucide-react';

import { cn } from '@/lib/utils';
import { minutesOf, type RecipeRow } from '@/features/meals/meal-plan-generator';
import { SLOT_FOR, type RamadanDay, type RamadanFlags } from '@/features/ramadan/ramadan-plan';
import { RAMADAN_CATEGORIES, ramadanBrowse, ramadanTiles, type RamadanCategory } from '@/features/ramadan/ramadan-browse';
import { SetupGlyph } from '@/features/ramadan/ramadan-setup-card';
import type { SetupIcon } from '@/features/ramadan/ramadan-setup';
import type { PantryLike } from '@/lib/pantry/engine';
import { tr, trn } from '@/lib/i18n';

type Family = { allergies: string[]; diets: string[]; cuisines: string[]; dislikes?: string[] };

/** The Recipes tab: seven photo tiles, then that kind of dish with a few filters. */
type Props = {
  recipes: RecipeRow[];
  flags: RamadanFlags;
  family: Family;
  pantry: PantryLike[];
  /** The week being filled, and putting a recipe on one of its days. */
  week: number;
  weeks: RamadanDay[][];
  onWeek: (w: number) => void;
  onAdd: (day: number, category: RamadanCategory, id: string) => void;
};

export function RamadanRecipesTab({ recipes, flags, family, pantry, week, weeks, onWeek, onAdd }: Props) {
  // The recipe whose day is being picked.
  const [adding, setAdding] = useState<string | null>(null);
  const [cat, setCat] = useState<RamadanCategory | null>(null);
  const [cuisine, setCuisine] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [fromPantry, setFromPantry] = useState(false);
  const [freezes, setFreezes] = useState(false);
  const [makeAhead, setMakeAhead] = useState(false);
  const [shown, setShown] = useState(24);
  const words = useDeferredValue(search);

  const tiles = useMemo(() => ramadanTiles(recipes, flags, family), [recipes, flags, family]);
  const list = useMemo(
    () => (cat ? ramadanBrowse(recipes, flags, family, { category: cat, cuisine, search: words, fromPantry, freezes, makeAhead }, pantry) : []),
    [cat, recipes, flags, family, cuisine, words, fromPantry, freezes, makeAhead, pantry]
  );

  if (!cat) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">{family.cuisines.length ? tr('Dishes from {0}, safe for your family.', [family.cuisines.map((c) => trn(c)).join(', ')]) : tr('Dishes safe for your family.')}</p>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {RAMADAN_CATEGORIES.filter((c) => tiles[c.key].count > 0).map((c) => (
            <li key={c.key}>
              <button
                type="button"
                onClick={() => {
                  setCat(c.key);
                  setShown(24);
                }}
                className="block w-full overflow-hidden rounded-2xl border-2 bg-card text-start transition-colors hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                {tiles[c.key].photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={tiles[c.key].photo!} alt="" loading="lazy" className="aspect-[4/3] w-full object-cover" />
                ) : (
                  <span className="flex aspect-[4/3] w-full items-center justify-center bg-muted text-muted-foreground">
                    <SetupGlyph icon={c.icon} size={32} />
                  </span>
                )}
                <span className="flex items-center gap-2 px-3 py-2.5">
                  <SetupGlyph icon={c.icon} size={18} />
                  <span className="min-w-0 flex-1 text-sm font-semibold leading-tight text-foreground">{tr(c.label)}</span>
                  <span className="text-xs font-medium text-muted-foreground">{tiles[c.key].count}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  const label = RAMADAN_CATEGORIES.find((c) => c.key === cat)!;
  const days = weeks[week] ?? [];
  const onDays = (id: string) => days.filter((d) => d[SLOT_FOR[cat]]?.id === id).map((d) => d.day);
  const chip = (on: boolean, onClick: () => void, icon: SetupIcon, text: string) => (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => {
        onClick();
        setShown(24);
      }}
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-full border-2 px-3 py-1.5 text-sm font-semibold transition-colors',
        on ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-foreground hover:border-primary/40'
      )}
    >
      <SetupGlyph icon={icon} size={16} /> {text}
    </button>
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <button type="button" onClick={() => setCat(null)} className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" /> {tr('All kinds')}
        </button>
      </div>
      <h2 className="flex items-center gap-2 text-lg font-bold text-foreground">
        <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-muted">
          <SetupGlyph icon={label.icon} size={18} />
        </span>
        {tr(label.label)} <span className="text-sm font-medium text-muted-foreground">({list.length})</span>
      </h2>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {weeks.map((_, i) => (
          <button key={i} type="button" aria-pressed={week === i} onClick={() => onWeek(i)} className={cn('shrink-0 rounded-full border px-3 py-1 text-sm font-semibold', week === i ? 'border-primary bg-primary text-primary-foreground' : 'hover:bg-muted')}>
            {tr('Week {0}', [i + 1])}
          </button>
        ))}
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {chip(fromPantry, () => setFromPantry(!fromPantry), 'bag', tr('From my pantry'))}
        {chip(freezes, () => setFreezes(!freezes), 'snowflake', tr('Freezes well'))}
        {chip(makeAhead, () => setMakeAhead(!makeAhead), 'moon', tr('Make ahead'))}
        {family.cuisines.length > 1 && family.cuisines.map((c) => chip(cuisine === c, () => setCuisine(cuisine === c ? null : c), 'plate', trn(c)))}
      </div>
      <label className="flex items-center gap-2 rounded-xl border-2 border-border bg-card px-3 py-2 focus-within:border-primary/50">
        <Search className="h-4 w-4 text-muted-foreground" />
        <input
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setShown(24);
          }}
          placeholder={tr('Search a dish')}
          className="w-full bg-transparent text-sm outline-none"
        />
      </label>
      {fromPantry && <p className="text-xs text-muted-foreground">{tr('Dishes you can make with what is in your pantry, or with one thing to buy.')}</p>}

      {list.length === 0 ? (
        <p className="rounded-2xl bg-muted/60 p-4 text-sm text-muted-foreground">
          {fromPantry ? tr('Nothing yet with what is in your pantry. Add what you have to your pantry, and dishes appear here.') : tr('No dish matches. Try another filter.')}
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {list.slice(0, shown).map(({ r, missing }) => (
            <li key={r.id}>
              <Link href={`/dashboard/recipes/c-${r.id}`} className="block overflow-hidden rounded-2xl border bg-card hover:bg-muted">
                {r.image_path ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={r.image_path} alt="" loading="lazy" className="aspect-[4/3] w-full object-cover" />
                ) : (
                  <span className="block aspect-[4/3] w-full bg-muted" />
                )}
                <span className="block px-3 pt-2 text-sm font-semibold text-foreground">{trn(r.name)}</span>
                <span className="block px-3 pb-3 text-xs text-muted-foreground">
                  {r.cuisine?.name ? `${trn(r.cuisine.name)} · ` : ''}
                  {tr('{0} min', [minutesOf(r)])}
                  {fromPantry && (missing.length ? ` · ${tr('To buy: {0}', [trn(missing[0]!)])}` : ` · ${tr('All in your pantry')}`)}
                </span>
              </Link>
              {adding === r.id ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {days.map((d) => (
                    <button
                      key={d.day}
                      type="button"
                      onClick={() => {
                        onAdd(d.day, cat, r.id);
                        setAdding(null);
                      }}
                      className="rounded-full border-2 px-2.5 py-1 text-xs font-semibold hover:border-primary"
                    >
                      {tr('Day {0}', [d.day])}
                    </button>
                  ))}
                </div>
              ) : (
                <button type="button" onClick={() => setAdding(r.id)} className={cn('mt-2 w-full rounded-xl border-2 py-2 text-sm font-semibold', onDays(r.id).length ? 'border-primary bg-primary text-primary-foreground' : 'hover:border-primary/40')}>
                  {onDays(r.id).length ? tr('On day {0}', [onDays(r.id).join(', ')]) : tr('Add to my week')}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {list.length > shown && (
        <button type="button" onClick={() => setShown(shown + 24)} className="w-full rounded-xl border-2 border-border py-2.5 text-sm font-semibold hover:border-primary/40">
          {tr('Show more ({0})', [list.length - shown])}
        </button>
      )}
    </div>
  );
}
