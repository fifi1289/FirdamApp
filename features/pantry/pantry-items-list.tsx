'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  Archive,
  CalendarDays,
  MoreHorizontal,
  Pencil,
  Plus,
  Sparkles,
  Search,
  Trash2,
} from 'lucide-react';
import { LevelChips, setStapleLevel } from '@/features/pantry/pantry-tools';
import { formatAmount } from '@/lib/pantry/units';

import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  PANTRY_CATEGORIES,
  type PantryCategory,
  type PantryItem,
} from '@/types/database';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { CATEGORY_ICONS } from '@/features/pantry/pantry-config';
import {
  PantryItemFormDialog,
  itemToValues,
  emptyItemValues,
  type PantryItemFormValues,
} from '@/features/pantry/pantry-item-form-dialog';
import { locale, tr, trn } from '@/lib/i18n';
import Link from 'next/link';
import { effectiveExpiry, shelfLife } from '@/supabase/functions/_shared/kitchen-items';
import { whoAvoids, type MemberAllergies } from '@/lib/recipes/allergens';

export { PANTRY_ITEMS_CHANGED } from '@/features/pantry/pantry-item-form-dialog';

type PantryStatus = 'fresh' | 'soon' | 'expired';

const STATUS_BADGE: Record<PantryStatus, { label: string; className: string }> = {
  fresh: {
    label: 'Fresh',
    className:
      'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  },
  soon: {
    label: 'Expiring Soon',
    className:
      'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  },
  expired: {
    label: tr('Expired'),
    className:
      'border-destructive/30 bg-destructive/10 text-destructive',
  },
};

function computeStatus(iso: string | null): {
  label: string;
  status: PantryStatus;
} | null {
  if (!iso) return null;
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  if (isNaN(date.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.round(
    (date.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
  );
  const label = date.toLocaleDateString(locale(), {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const status: PantryStatus =
    diffDays < 0 ? 'expired' : diffDays <= 7 ? 'soon' : 'fresh';
  return { label, status };
}

function relativeExpiration(iso: string | null): string | null {
  if (!iso) return null;
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  if (isNaN(date.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.round(
    (date.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
  );
  if (diffDays === 0) return tr('Expires today');
  if (diffDays === 1) return tr('Expires tomorrow');
  if (diffDays === -1) return tr('Expired yesterday');
  if (diffDays > 0) {
    if (diffDays >= 14) {
      const weeks = Math.round(diffDays / 7);
      return (weeks === 1 ? tr('Expires in 1 week') : tr('Expires in {0} weeks', [weeks]));
    }
    return tr('Expires in {0} days', [diffDays]);
  }
  const ago = Math.abs(diffDays);
  if (ago >= 14) {
    const weeks = Math.round(ago / 7);
    return (weeks === 1 ? tr('Expired 1 week ago') : tr('Expired {0} weeks ago', [weeks]));
  }
  return (ago === 1 ? tr('Expired 1 day ago') : tr('Expired {0} days ago', [ago]));
}

function PantryItemCard({
  item,
  family,
  onEdit,
  onDelete,
}: {
  item: PantryItem;
  family: { allergies: string[]; members: MemberAllergies[]; people: number };
  onEdit: (item: PantryItem) => void;
  onDelete: (item: PantryItem) => void;
}) {
  // A food everyone avoids gets no recipes (none would be safe), only what to do with it;
  // a food only some avoid gets recipes for the others.
  const who = whoAvoids(item.name, family.allergies, family.members, family.people);
  const Icon = CATEGORY_ICONS[item.category] ?? Archive;
  // Items without a typed date get an estimate (≈) from the day they were added.
  const eff = effectiveExpiry(item);
  const exp = computeStatus(eff.date);
  const relative = relativeExpiration(eff.date);
  const life = exp && exp.status !== 'fresh' ? shelfLife(item.name, item.category) : null;

  return (
    <div className="group rounded-xl border border-border/60 bg-card p-4 transition-colors hover:border-border">
      <div className="flex items-start gap-3">
        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm font-semibold text-foreground">{trn(item.name)}</p>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 opacity-0 transition-opacity group-hover:opacity-100"
                  aria-label={tr('Item actions')}
                >
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => onEdit(item)}>
                  <Pencil className="mr-2 h-4 w-4" />
                  {tr('Edit')}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => onDelete(item)}
                  className="text-destructive focus:text-destructive"
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  {tr('Delete')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="text-[10px] font-medium">
              {trn(item.category)}
            </Badge>
            {exp && (
              <Badge
                variant="outline"
                className={cn('text-[10px] font-medium', STATUS_BADGE[eff.estimated && exp.status === 'expired' ? 'soon' : exp.status].className)}
              >
                {eff.estimated && exp.status === 'expired' ? tr('Check it') : `${eff.estimated ? '≈ ' : ''}${tr(STATUS_BADGE[exp.status].label)}`}
              </Badge>
            )}
            {item.tracking === 'level' ? (
              <LevelChips size="xs" value={item.level ?? 'full'} onChange={(l) => setStapleLevel(item, l)} />
            ) : (
              <span className="text-xs font-medium tabular-nums text-muted-foreground">
                {formatAmount(Number(item.quantity), item.unit)}
              </span>
            )}
          </div>
          {exp && relative && (
            <div className="mt-2">
              <p
                className={cn(
                  'flex items-center gap-1 text-xs font-medium',
                  exp.status === 'expired' && !eff.estimated
                    ? 'text-destructive'
                    : exp.status === 'soon'
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-muted-foreground'
                )}
              >
                <CalendarDays className="h-3.5 w-3.5 shrink-0" />
                {eff.estimated ? `≈ ${trn(relative)}` : trn(relative)}
              </p>
              <p className="mt-0.5 pl-[18px] text-[11px] text-muted-foreground/80">
                {eff.estimated ? tr('Estimated from the day you added it') : tr(exp.label)}
              </p>
            </div>
          )}
          {exp && exp.status !== 'fresh' && who.everyone ? (
            <div className="mt-2 rounded-lg bg-destructive/10 p-2.5 text-xs leading-relaxed text-destructive">
              {tr('Your family avoids {0}, so no recipe with it is safe for you. Give it to a neighbour or a food bank before it goes to waste.', [trn(who.allergies[0]!).toLowerCase()])}
              <button type="button" onClick={() => onDelete(item)} className="mt-1 block font-semibold hover:underline">
                {tr('Remove from pantry ›')}
              </button>
            </div>
          ) : life && (
            <div className="mt-2 rounded-lg bg-brand-sage/10 p-2.5 text-xs leading-relaxed text-foreground/80">
              <span className="font-semibold text-brand-sage">{tr('Save it: ')}</span>
              {tr(life.save)}
              {who.names.length > 0 && (
                <span className="mt-1 block text-destructive">
                  {tr('{0} avoids {1}. Cook it for the others and keep {0}’s portion separate.', [who.names.join(tr(' and ')), trn(who.allergies[0]!).toLowerCase()])}
                </span>
              )}
              <Link
                href={
                  who.names.length
                    ? `/dashboard/recipes?use=${encodeURIComponent(item.name)}&allow=${encodeURIComponent(who.allergies.join(','))}&except=${encodeURIComponent(who.names.join(','))}`
                    : `/dashboard/recipes?use=${encodeURIComponent(item.name)}`
                }
                className="mt-1 block font-semibold text-primary hover:underline"
              >
                {who.names.length
                  ? tr('Recipes with {0} for everyone except {1} ›', [trn(item.name).toLowerCase(), who.names.join(tr(' and '))])
                  : tr('Recipes with {0} ›', [trn(item.name).toLowerCase()])}
              </Link>
            </div>
          )}
          {item.notes && (
            <p className="mt-1.5 line-clamp-2 text-xs text-muted-foreground">
              {trn(item.notes)}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

type SortOption = 'expiration' | 'recent' | 'name' | 'category';

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: 'expiration', label: 'Expiration Date (Soonest First)' },
  { value: 'recent', label: 'Recently Added' },
  { value: 'name', label: 'Name (A–Z)' },
  { value: 'category', label: 'Category' },
];

function sortItems(list: PantryItem[], sort: SortOption): PantryItem[] {
  const sorted = [...list];
  switch (sort) {
    case 'expiration':
      sorted.sort((a, b) => {
        const ea = effectiveExpiry(a).date;
        const eb = effectiveExpiry(b).date;
        if (!ea && !eb) return 0;
        if (!ea) return 1;
        if (!eb) return -1;
        return ea.localeCompare(eb);
      });
      break;
    case 'recent':
      sorted.sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''));
      break;
    case 'name':
      sorted.sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
      );
      break;
    case 'category':
      sorted.sort((a, b) => {
        const c = (a.category ?? '').localeCompare(b.category ?? '', undefined, {
          sensitivity: 'base',
        });
        if (c !== 0) return c;
        return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
      });
      break;
  }
  return sorted;
}

function CategoryChip({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
        active
          ? 'border-primary bg-primary text-primary-foreground'
          : 'border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground'
      )}
    >
      {trn(label)}
    </button>
  );
}

export function PantryItemsList() {
  const supabase = createSupabaseBrowserClient();
  const [items, setItems] = useState<PantryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState<PantryCategory | 'All'>('All');
  const [sort, setSort] = useState<SortOption>('recent');
  const [editingItem, setEditingItem] = useState<PantryItem | null>(null);
  const [editValues, setEditValues] = useState<PantryItemFormValues>(emptyItemValues());
  const [editOpen, setEditOpen] = useState(false);
  const [deletingItem, setDeletingItem] = useState<PantryItem | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [family, setFamily] = useState<{ allergies: string[]; members: MemberAllergies[]; people: number }>({ allergies: [], members: [], people: 1 });
  useEffect(() => {
    Promise.all([
      supabase.from('meal_preferences').select('allergies').maybeSingle(),
      supabase.from('family_members').select('first_name, relationship, allergies'),
    ]).then(([p, m]) => {
      const members = (m.data ?? []) as { first_name: string; relationship: string; allergies: string[] | null }[];
      setFamily({
        allergies: (((p.data as { allergies?: string[] | null } | null)?.allergies) ?? []).filter(Boolean),
        members,
        // The account holder eats too, unless they're listed as "Self".
        people: members.length + (members.some((x) => x.relationship === 'Self') ? 0 : 1),
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadItems = useCallback(async () => {
    const { data, error } = await supabase
      .from('pantry_items')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Failed to load pantry items:', error.message);
    }
    setItems(data ?? []);
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    loadItems();
    const handler = () => loadItems();
    window.addEventListener('pantry-items-changed', handler);
    return () => window.removeEventListener('pantry-items-changed', handler);
  }, [loadItems]);

  const startEdit = (item: PantryItem) => {
    setEditingItem(item);
    setEditValues(itemToValues(item));
    setEditOpen(true);
  };

  const confirmDelete = async () => {
    if (!deletingItem) return;
    const id = deletingItem.id;
    setDeleting(true);
    const { error } = await supabase.from('pantry_items').delete().eq('id', id);
    setDeleting(false);
    if (error) {
      console.error('Failed to delete item:', error.message);
      toast.error(tr('Could not delete item'), { description: error.message });
      return;
    }
    setItems((prev) => prev.filter((i) => i.id !== id));
    setDeleteOpen(false);
    setDeletingItem(null);
    toast.success(tr('Item removed from pantry'));
  };

  if (loading) {
    return (
      <Card className="border-dashed">
        <CardContent className="flex flex-col items-center justify-center px-6 py-20 text-center">
          <p className="text-sm text-muted-foreground">{tr('Loading your pantry…')}</p>
        </CardContent>
      </Card>
    );
  }

  if (items.length === 0) {
    return (
      <Card className="border-dashed">
        <CardContent className="flex flex-col items-center justify-center px-6 py-20 text-center">
          <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Archive className="h-7 w-7" />
          </span>
          <h3 className="mt-5 text-lg font-semibold text-foreground">
            {tr('Your pantry is empty')}
          </h3>
          <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">
            {tr('Tick what you have in 2 minutes, or type it in the quick-add bar above. After that, cooking and shopping keep it up to date.')}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Button size="sm" onClick={() => window.dispatchEvent(new Event('pantry-open-setup'))}>
              <Sparkles className="mr-2 h-4 w-4" />
              {tr('Quick setup (2 minutes)')}
            </Button>
            <Button size="sm" variant="outline" onClick={() => window.dispatchEvent(new Event('pantry-open-add'))}>
              <Plus className="mr-2 h-4 w-4" />
              {tr('Add one item')}
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  const trimmedSearch = search.trim().toLowerCase();
  const filtered = items.filter((item) => {
    const matchesSearch =
      !trimmedSearch || item.name.toLowerCase().includes(trimmedSearch);
    const matchesCategory =
      activeCategory === 'All' || item.category === activeCategory;
    return matchesSearch && matchesCategory;
  });
  const sorted = sortItems(filtered, sort);

  return (
    <>
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative max-w-sm flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tr('Search items by name…')}
              className="pl-9"
              aria-label={tr('Search pantry items')}
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground">{tr('Sort by')}</span>
            <Select value={sort} onValueChange={(v) => setSort(v as SortOption)}>
              <SelectTrigger className="h-9 w-[230px]" aria-label={tr('Sort pantry items')}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SORT_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {tr(o.label)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <CategoryChip
            label={tr('All')}
            active={activeCategory === 'All'}
            onClick={() => setActiveCategory('All')}
          />
          {PANTRY_CATEGORIES.map((c) => (
            <CategoryChip
              key={c}
              label={trn(c)}
              active={activeCategory === c}
              onClick={() => setActiveCategory(c)}
            />
          ))}
        </div>

        {filtered.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                <Search className="h-6 w-6" />
              </span>
              <h3 className="mt-4 text-base font-semibold text-foreground">
                {tr('No matching items')}
              </h3>
              <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                {tr('Try a different search term or category filter.')}
              </p>
              <Button
                variant="outline"
                size="sm"
                className="mt-5"
                onClick={() => {
                  setSearch('');
                  setActiveCategory('All');
                }}
              >
                {tr('Clear filters')}
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {sorted.map((item) => (
              <PantryItemCard
                key={item.id}
                item={item}
                family={family}
                onEdit={startEdit}
                onDelete={(i) => {
                  setDeletingItem(i);
                  setDeleteOpen(true);
                }}
              />
            ))}
          </div>
        )}
      </div>

      <PantryItemFormDialog
        mode="edit"
        open={editOpen}
        onOpenChange={setEditOpen}
        values={editValues}
        onValuesChange={setEditValues}
        item={editingItem ?? undefined}
      />

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{tr('Delete item?')}</AlertDialogTitle>
            <AlertDialogDescription>
              {deletingItem
                ? tr('"{0}" will be permanently removed from your pantry.', [deletingItem.name])
                : tr('This item will be permanently removed.')}{' '}
              {tr('This action cannot be undone.')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>{tr('Cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? tr('Deleting…') : tr('Delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
