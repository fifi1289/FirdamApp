// GENERATED from features/ramadan/ramadan-guests.ts by mobile/scripts/sync-shared.mjs — do not edit here.
import { minutesOf, recipeSuits, SOFT_DIETS, toMockMeal, type GeneratedMealPlan, type RecipeRow } from './plan-core';
import { readyMinutes, type RamadanFlags } from './ramadan-plan';
import type { SetupIcon } from './ramadan-setup';

/**
 * Iftar guests, both ways: hosting (the Guests planner, set to iftar) or invited
 * ("what do we bring?"): dishes that travel well and can be made ahead, sized for
 * everyone at the host's table, with the time to start so it's ready to leave.
 * Shared by the website and the app (sync-shared.mjs).
 */

export type BringKind = 'dessert' | 'starter' | 'drink' | 'bread' | 'buy';

export const BRING: { key: BringKind; label: string; icon: SetupIcon }[] = [
  { key: 'dessert', label: 'A dessert', icon: 'cake' },
  { key: 'starter', label: 'A salad or starter', icon: 'leaf' },
  { key: 'drink', label: 'A drink', icon: 'cup' },
  { key: 'bread', label: 'Bread or pastries', icon: 'utensils' },
  { key: 'buy', label: 'A gift box to buy', icon: 'bag' },
];

/** Shop items for "A gift box to buy" (names from Ramadan shopping). */
export const BRING_TO_BUY = ['Medjool dates', 'Chocolate-covered dates', 'Baklava box', 'Turkish delight'];

const typeOf = (r: RecipeRow) => (r.meal_type?.name ?? '').toLowerCase();
const SOUP = /\b(soup|soupe|shorba|chorba|harira|broth|bissara)\b/i;
const BREAD = /\b(bread|msemen|meloui|baghrir|harcha|khobz|pita|naan|paratha|roti|börek|borek|burek|fatayer|manakish|man'?oushe|simit|ka'?ak|briouat|samosa|sambusa|empanada|bun|rolls?|croissant|focaccia|pastr(y|ies)|pie)\b/i;
// Fried dishes go soft on the way.
const SOGGY = /\b(fried|fritters?|tempura|crispy|pakoras?|bhaji|chips|fries)\b/i;

/** Dishes to bring, best first: made ahead, quick, in the family's cuisines. */
export function bringPool(kind: BringKind, recipes: RecipeRow[], flags: RamadanFlags, family: { allergies: string[]; diets: string[]; cuisines: string[] }): RecipeRow[] {
  if (kind === 'buy') return [];
  const hard = family.diets.filter((d) => !SOFT_DIETS.includes(d.toLowerCase()));
  const safe = recipes.filter((r) => recipeSuits(r, family.allergies, hard) && !SOUP.test(r.name) && !SOGGY.test(r.name) && minutesOf(r) > 0);
  const pool =
    kind === 'dessert'
      ? safe.filter((r) => typeOf(r) === 'dessert')
      : kind === 'starter'
        ? safe.filter((r) => ['starter', 'salad'].includes(typeOf(r)))
        : kind === 'drink'
          ? safe.filter((r) => typeOf(r) === 'drink' && !/\b(coffee|espresso|latte|tea|chai)\b/i.test(r.name))
          : safe.filter((r) => BREAD.test(r.name) && typeOf(r) !== 'dessert');
  const mine = new Set(family.cuisines);
  const score = (r: RecipeRow) => (flags.makeAhead.has(r.id) ? 0 : 1) * 2 + (r.cuisine && mine.has(r.cuisine.name) ? 0 : 1) + (minutesOf(r) > 90 ? 2 : 0);
  return [...pool].sort((a, b) => score(a) - score(b) || minutesOf(a) - minutesOf(b));
}

/** "HH:MM" to leave → "HH:MM" to start cooking (ready 15 minutes before leaving). */
export function bringStart(leave: string, r: RecipeRow, people: number): string {
  const [h, m] = leave.split(':').map(Number);
  // A dish for a whole table: about ¾ portion each, since there are other dishes.
  const t = h! * 60 + m! - 15 - readyMinutes(r, Math.max(2, people * 0.75));
  const q = Math.floor(t / 15) * 15;
  return `${String(Math.floor(((q % 1440) + 1440) % 1440 / 60)).padStart(2, '0')}:${String(((q % 60) + 60) % 60).padStart(2, '0')}`;
}

/** The dish as a one-day plan, so the usual "what's missing" and shopping code can use it. */
export function bringAsPlan(r: RecipeRow, people: number, date: string): GeneratedMealPlan {
  return {
    id: `bring-${date}`,
    duration: 1,
    weekStartDate: date,
    days: [{ dayIndex: 0, dayName: '', date, meals: [toMockMeal(r, 'Iftar', Math.max(2, Math.round(people * 0.75)))] }],
  };
}
