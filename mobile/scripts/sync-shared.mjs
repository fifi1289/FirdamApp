#!/usr/bin/env node
/**
 * Copies the pure logic the website and the app share into mobile/src/shared,
 * rewriting imports so they resolve inside the app. Run from the repo root or
 * from mobile/:  node mobile/scripts/sync-shared.mjs
 * CI fails if the copies are out of date, so edit the sources, then re-run.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const mobile = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const repo = resolve(mobile, '..');
const out = join(mobile, 'src', 'shared');

const FILES = {
  'supabase/functions/_shared/allergens.ts': 'allergens.ts',
  'features/meals/meals-config.ts': 'meals-config.ts',
  'features/meals/meal-images.ts': 'meal-images.ts',
  'features/meals/plan-core.ts': 'plan-core.ts',
  'features/kitchen-setup/setup-core.ts': 'setup-core.ts',
  'features/kitchen-setup/cuisine-search.ts': 'cuisine-search.ts',
  'features/kitchen-setup/day-plan.ts': 'day-plan.ts',
  'features/kitchen-setup/cook-guide.ts': 'cook-guide.ts',
  'features/kitchen-setup/guests-core.ts': 'guests-core.ts',
  'features/kitchen-setup/guest-menus.ts': 'guest-menus.ts',
  'features/groceries/grocery-utils.ts': 'grocery-utils.ts',
  'supabase/functions/_shared/pantry-units.ts': 'pantry-units.ts',
  'supabase/functions/_shared/pantry-engine.ts': 'pantry-engine.ts',
  'supabase/functions/_shared/pantry-portions.ts': 'pantry-portions.ts',
  'supabase/functions/_shared/halal.ts': 'halal.ts',
  'supabase/functions/_shared/kitchen-items.ts': 'kitchen-items.ts',
  'features/meals/have-it.ts': 'have-it.ts',
  'features/budget/finance-core.ts': 'finance-core.ts',
  'features/home/home-features.ts': 'home-features.ts',
  'features/groceries/shopping-departments.ts': 'shopping-departments.ts',
  'features/groceries/shop-links.ts': 'shop-links.ts',
  'features/recipes/kitchen-tools.ts': 'kitchen-tools.ts',
  'features/recipes/step-heat.ts': 'step-heat.ts',
  'features/ramadan/ramadan-shopping.ts': 'ramadan-shopping.ts',
  'features/ramadan/ramadan-plan.ts': 'ramadan-plan.ts',
  'features/ramadan/ramadan-setup.ts': 'ramadan-setup.ts',
  'features/ramadan/ramadan-day.ts': 'ramadan-day.ts',
  'features/ramadan/ramadan-guests.ts': 'ramadan-guests.ts',
  'features/ramadan/ramadan-browse.ts': 'ramadan-browse.ts',
  'features/ramadan/ramadan-share.ts': 'ramadan-share.ts',
  'features/ramadan/ramadan-nights.ts': 'ramadan-nights.ts',
  'features/ramadan/ramadan-family.ts': 'ramadan-family.ts',
  'features/groceries/partners.ts': 'partners.ts',
  'features/calendar/calendar-core.ts': 'calendar-core.ts',
  'features/weekend/weekend-core.ts': 'weekend-core.ts',
  'features/weekend/weekend-library.ts': 'weekend-library.ts',
  'features/fasting/makeup-core.ts': 'makeup-core.ts',
  'features/quran/duas.ts': 'duas.ts',
  'features/quran/surahs.ts': 'surahs.ts',
  'features/quran/quran-core.ts': 'quran-core.ts',
  'features/travel/travel-data.ts': 'travel-data.ts',
  'features/women/women-network.ts': 'women-network.ts',
  'features/prayer-times/method-by-country.ts': 'method-by-country.ts',
  'features/lunchbox/lunchbox-core.ts': 'lunchbox-core.ts',
  'features/little-plates/little-plates-core.ts': 'little-plates-core.ts',
  'features/newcomer/newcomer-core.ts': 'newcomer-core.ts',
  'features/newcomer/newcomer-canada.ts': 'newcomer-canada.ts',
  'features/newcomer/newcomer-countries.ts': 'newcomer-countries.ts',
};

const REWRITES = [
  [/'@\/lib\/recipes\/allergens'/g, "'./allergens'"],
  [/'@\/features\/meals\/meals-config'/g, "'./meals-config'"],
  [/'@\/features\/meals\/meal-images'/g, "'./meal-images'"],
  [/'@\/features\/kitchen-setup\/setup-core'/g, "'./setup-core'"],
  [/'@\/supabase\/functions\/_shared\/(pantry-[a-z]+|kitchen-items)'/g, "'./$1'"],
  [/'@\/features\/groceries\/grocery-utils'/g, "'./grocery-utils'"],
  [/'@\/features\/quran\/surahs'/g, "'./surahs'"],
  [/'@\/features\/groceries\/shop-links'/g, "'./shop-links'"],
  [/'@\/features\/fasting\/makeup-core'/g, "'./makeup-core'"],
  [/'@\/features\/meals\/plan-core'/g, "'./plan-core'"],
  [/'@\/features\/kitchen-setup\/(guests-core|day-plan)'/g, "'./$1'"],
  [/'@\/features\/ramadan\/(ramadan-plan|ramadan-setup|ramadan-browse)'/g, "'./$1'"],
  [/'@\/types\/database'/g, "'../lib/db-types'"],
  [/(from\s+["']\.\/[a-z-]+)\.ts(["'])/g, '$1$2'],
];

mkdirSync(out, { recursive: true });
for (const [source, target] of Object.entries(FILES)) {
  let text = readFileSync(join(repo, source), 'utf8');
  for (const [pattern, replacement] of REWRITES) text = text.replace(pattern, replacement);
  const header = `// GENERATED from ${source} by mobile/scripts/sync-shared.mjs — do not edit here.\n`;
  writeFileSync(join(out, target), header + text);
}
console.log(`Synced ${Object.keys(FILES).length} shared files into mobile/src/shared`);
