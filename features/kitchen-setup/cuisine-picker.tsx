'use client';

import { Fragment, useMemo, useState, type ReactNode } from 'react';
import { Search, X } from 'lucide-react';

import { cuisineMatches } from '@/features/kitchen-setup/cuisine-search';
import { cn } from '@/lib/utils';
import { tr } from '@/lib/i18n';

export interface CuisineOption {
  key: string;
  label?: string;
}

/**
 * Pick cuisines by searching: what is chosen shows first, a few favourites show
 * under it, and typing a country or cuisine finds the rest (no sliding through
 * long rows). The same in the app. `single` = one choice (it replaces the last).
 * `compact` = the search box opens with "Add a cuisine" (several pickers on a page).
 */
export function CuisinePicker({
  options,
  picked,
  onToggle,
  single = false,
  suggest = 8,
  compact = false,
  renderItem,
  listClassName,
  first,
}: {
  options: CuisineOption[];
  picked: string[];
  onToggle: (key: string) => void;
  single?: boolean;
  suggest?: number;
  compact?: boolean;
  /** Draw an option your own way (photo tiles); defaults to a chip. */
  renderItem?: (o: CuisineOption, on: boolean, toggle: () => void) => ReactNode;
  /** Layout of the chosen and found options (defaults to wrapping chips). */
  listClassName?: string;
  /** Drawn before the options, such as a "Surprise me" tile. */
  first?: ReactNode;
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(!compact);
  const labelOf = (o: CuisineOption) => tr(o.label ?? o.key);
  const toggle = (key: string) => {
    onToggle(key);
    if (single || compact) setQuery('');
  };
  const chosen = options.filter((o) => picked.includes(o.key));
  const results = useMemo(() => {
    const rest = options.filter((o) => !picked.includes(o.key));
    return query.trim() ? rest.filter((o) => cuisineMatches(o.key, labelOf(o), query)).slice(0, 24) : rest.slice(0, suggest);
  }, [options, picked, query, suggest]); // eslint-disable-line react-hooks/exhaustive-deps

  const list = listClassName ?? 'flex flex-wrap gap-2';
  const draw = (o: CuisineOption, on: boolean) =>
    renderItem ? (
      renderItem(o, on, () => toggle(o.key))
    ) : (
      <button
        type="button"
        aria-pressed={on}
        onClick={() => toggle(o.key)}
        className={cn('h-11 rounded-full border px-4 font-semibold', on ? 'border-foreground bg-foreground text-background' : 'bg-card hover:bg-muted')}
      >
        {labelOf(o)}
      </button>
    );

  return (
    <div className="space-y-3">
      {(chosen.length > 0 || first) && (
        <div className={list}>
          {first}
          {chosen.map((o) => (
            <Fragment key={o.key}>{draw(o, true)}</Fragment>
          ))}
        </div>
      )}
      {open ? (
        <>
          <label className="flex h-12 items-center gap-2 rounded-xl border bg-card px-3 focus-within:ring-2 focus-within:ring-ring">
            <Search className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="sr-only">{tr('Search a country or cuisine')}</span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tr('Search a country or cuisine')}
              autoComplete="off"
              className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
            />
            {query && (
              <button type="button" onClick={() => setQuery('')} aria-label={tr('Clear')} className="rounded-full p-1 text-muted-foreground hover:text-foreground">
                <X className="h-4 w-4" />
              </button>
            )}
          </label>
          {results.length ? (
            <div className={list}>
              {results.map((o) => (
                <Fragment key={o.key}>{draw(o, false)}</Fragment>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">{tr('No cuisine found. Try the country name.')}</p>
          )}
        </>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="rounded-full border border-dashed border-primary px-4 py-2 text-sm font-semibold text-primary hover:bg-primary/5">
          {chosen.length ? tr('Change cuisine') : tr('Add a cuisine')}
        </button>
      )}
    </div>
  );
}
