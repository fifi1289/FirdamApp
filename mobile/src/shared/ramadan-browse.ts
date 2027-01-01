// GENERATED from features/ramadan/ramadan-browse.ts by mobile/scripts/sync-shared.mjs — do not edit here.
import { SOFT_DIETS, cuisineNames, recipeSuits, type RecipeRow } from './plan-core';
import { checkNeeds, type PantryLike } from './pantry-engine';
import { ramadanCategory, type RamadanCategory, type RamadanFlags } from './ramadan-plan';
import type { SetupIcon } from './ramadan-setup';

/**
 * The Ramadan Recipes tab: seven kinds of dish, each a photo tile, and a few filters
 * (from my pantry, freezes well, make ahead, cuisine, search). Only recipes safe for
 * the family's allergies and diets, from their chosen cuisines. Shared by the website
 * and the app (sync-shared.mjs).
 */

export type { RamadanCategory };
export { ramadanCategory };

export const RAMADAN_CATEGORIES: { key: RamadanCategory; label: string; icon: SetupIcon }[] = [
  { key: 'soups', label: 'Soups', icon: 'soup' },
  { key: 'breads', label: 'Breads and savoury pastries', icon: 'wheat' },
  { key: 'salads', label: 'Salads and starters', icon: 'leaf' },
  { key: 'mains', label: 'Mains', icon: 'plate' },
  { key: 'sweets', label: 'Sweets', icon: 'cake' },
  { key: 'drinks', label: 'Drinks', icon: 'cup' },
  { key: 'suhoor', label: 'Suhoor', icon: 'egg' },
];

const typeOf = (r: RecipeRow) => (r.meal_type?.name ?? '').toLowerCase();

export type BrowseFilters = {
  category: RamadanCategory;
  cuisine?: string | null;
  search?: string;
  fromPantry?: boolean;
  freezes?: boolean;
  makeAhead?: boolean;
};

/** What's missing from the pantry to cook a recipe (salt, oil and the like don't count). */
export function missingFromPantry(r: RecipeRow, pantry: PantryLike[]): string[] {
  const needs = r.recipe_ingredients
    .map((ri) => ({ name: ri.ingredient?.name ?? '', quantity: ri.quantity != null && Number(ri.quantity) > 0 ? Number(ri.quantity) : null, unit: ri.unit ?? '' }))
    .filter((n) => n.name);
  if (!needs.length) return ['?'];
  return checkNeeds(needs, pantry)
    .lines.filter((l) => l.status === 'missing')
    .map((l) => l.need.name);
}

/**
 * The recipes for one tile: safe for the family, in their cuisines (all cuisines when
 * they chose none), with the filters on. "From my pantry" keeps dishes missing at most
 * one ingredient, fewest missing first.
 */
export function ramadanBrowse(
  recipes: RecipeRow[],
  flags: RamadanFlags,
  family: { allergies: string[]; diets: string[]; cuisines: string[]; dislikes?: string[] },
  f: BrowseFilters,
  pantry: PantryLike[] = []
): { r: RecipeRow; missing: string[] }[] {
  const hard = family.diets.filter((d) => !SOFT_DIETS.includes(d.toLowerCase()));
  const dislikes = (family.dislikes ?? []).map((d) => d.toLowerCase());
  const words = (f.search ?? '').trim().toLowerCase();
  const cuisines = f.cuisine ? [f.cuisine] : family.cuisines;
  const out: { r: RecipeRow; missing: string[] }[] = [];
  for (const r of recipes) {
    const inCategory = f.category === 'suhoor' ? flags.suhoor.has(r.id) && typeOf(r) !== 'drink' : ramadanCategory(r, flags) === f.category;
    if (!inCategory) continue;
    if (cuisines.length && !cuisineNames(r).some((c) => cuisines.includes(c))) continue;
    if (words && !r.name.toLowerCase().includes(words) && !(r.cuisine?.name ?? '').toLowerCase().includes(words)) continue;
    if (f.freezes && !flags.freezer.has(r.id)) continue;
    if (f.makeAhead && !flags.makeAhead.has(r.id)) continue;
    if (!recipeSuits(r, family.allergies, hard)) continue;
    if (dislikes.some((d) => r.recipe_ingredients.some((ri) => (ri.ingredient?.name ?? '').toLowerCase().includes(d)))) continue;
    const missing = f.fromPantry ? missingFromPantry(r, pantry) : [];
    if (f.fromPantry && (missing.length > 1 || missing[0] === '?')) continue;
    out.push({ r, missing });
  }
  return f.fromPantry ? out.sort((a, b) => a.missing.length - b.missing.length) : out;
}

/** How many dishes each tile has for the family, and one photo for it. */
export function ramadanTiles(
  recipes: RecipeRow[],
  flags: RamadanFlags,
  family: { allergies: string[]; diets: string[]; cuisines: string[]; dislikes?: string[] }
): Record<RamadanCategory, { count: number; photo: string | null }> {
  const out = {} as Record<RamadanCategory, { count: number; photo: string | null }>;
  for (const c of RAMADAN_CATEGORIES) {
    const list = ramadanBrowse(recipes, flags, family, { category: c.key });
    out[c.key] = { count: list.length, photo: list.find((x) => x.r.image_path)?.r.image_path ?? null };
  }
  return out;
}
