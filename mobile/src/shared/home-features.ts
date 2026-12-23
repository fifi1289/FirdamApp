// GENERATED from features/home/home-features.ts by mobile/scripts/sync-shared.mjs — do not edit here.
/**
 * Every Firdam feature, shared by the website and the phone app (the app gets a
 * copy via mobile/scripts/sync-shared.mjs). On the app's Home, the next prayer
 * sits in the middle of a ring with the family's 5 favourites around it; the
 * rest are one tap away in "All features". The website lists every feature in
 * its sidebar; the web paths keep both pointed at the same places.
 */
export type HomeFeatureId =
  | 'prayer'
  | 'qibla'
  | 'ramadan'
  | 'quran'
  | 'fasting'
  | 'halal'
  | 'kitchen'
  | 'meals'
  | 'recipes'
  | 'shopping'
  | 'pantry'
  | 'finance'
  | 'zakat'
  | 'calendar'
  | 'family'
  | 'learning'
  | 'services'
  | 'travel'
  | 'newcomer'
  | 'weekend';

export type HomeFeatureGroup = 'Faith' | 'Kitchen' | 'Family' | 'Everyday';

/** `soon`: shown as "Coming soon", can't be a favourite. */
export const HOME_FEATURES: { id: HomeFeatureId; label: string; web: string; app: string; group: HomeFeatureGroup; soon?: boolean }[] = [
  { id: 'prayer', label: 'Prayer', web: '/dashboard/prayer-times', app: '/prayer', group: 'Faith' },
  // Prayer holds the prayer times and the Qibla. Until Ramadan, Firdam shows only what families
  // use (see the plan to Ramadan); Ramadan holds iftar and suhoor, shopping and Quran & duas.
  // Hidden for now: halal places, calendar, finance, travel, weekend, services, newcomer.
  { id: 'ramadan', label: 'Ramadan', web: '/dashboard/ramadan', app: '/ramadan', group: 'Faith' },
  { id: 'fasting', label: 'Fasting', web: '/dashboard/fasting', app: '/fasting', group: 'Faith' },
  { id: 'zakat', label: 'Zakat', web: '/dashboard/zakat', app: '/finance?tab=zakat&only=1', group: 'Faith' },
  { id: 'kitchen', label: 'Kitchen', web: '/dashboard/kitchen', app: '/kitchen', group: 'Kitchen' },
  { id: 'meals', label: 'Meal plan', web: '/dashboard/meals', app: '/kitchen?section=plan', group: 'Kitchen' },
  { id: 'recipes', label: 'Recipes', web: '/dashboard/recipes', app: '/kitchen?section=recipes', group: 'Kitchen' },
  { id: 'shopping', label: 'Shopping', web: '/dashboard/shopping', app: '/kitchen?section=shopping', group: 'Kitchen' },
  { id: 'pantry', label: 'Pantry', web: '/dashboard/pantry', app: '/kitchen?section=pantry', group: 'Kitchen' },
  { id: 'family', label: 'Family', web: '/dashboard/family', app: '/family', group: 'Family' },
  { id: 'learning', label: 'Learning', web: '/dashboard/learning', app: '/learning', group: 'Family' },
];

export const HOME_FEATURE_GROUPS: HomeFeatureGroup[] = ['Faith', 'Kitchen', 'Family'];

/** How many favourites fit around the prayer on Home. */
export const MAX_FAVOURITES = 7;

/** Until the family chooses their own. */
export const DEFAULT_FAVOURITES: HomeFeatureId[] = ['ramadan', 'fasting', 'zakat', 'kitchen', 'shopping', 'family', 'learning'];

/** Keeps only known features, without repeats, at most MAX_FAVOURITES. Prayer is always in the middle of the ring, so it is never a favourite. */
export function cleanFavourites(ids: unknown): HomeFeatureId[] {
  if (!Array.isArray(ids)) return [...DEFAULT_FAVOURITES];
  const known = new Set(HOME_FEATURES.filter((f) => !f.soon).map((f) => f.id));
  const out: HomeFeatureId[] = [];
  for (const id of ids) {
    if (typeof id === 'string' && id !== 'prayer' && known.has(id as HomeFeatureId) && !out.includes(id as HomeFeatureId)) out.push(id as HomeFeatureId);
  }
  return out.length ? out.slice(0, MAX_FAVOURITES) : [...DEFAULT_FAVOURITES];
}

/** Where item i of n sits on the ring, as a fraction of the radius (0 = top, clockwise). */
export function ringPoint(i: number, n: number): { x: number; y: number } {
  const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
  return { x: Math.cos(a), y: Math.sin(a) };
}
