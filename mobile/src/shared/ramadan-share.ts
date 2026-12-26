// GENERATED from features/ramadan/ramadan-share.ts by mobile/scripts/sync-shared.mjs — do not edit here.
/**
 * One Ramadan plan for the whole household.
 *
 * Whoever set up Ramadan first is the plan's owner: everyone else in the household
 * sees the same 30 days (same settings, same swaps, same random choices). Allergies
 * are those of EVERY person in the household, so the shared plan is safe for all.
 * Read through the database function household_ramadan_share().
 */
import { readRamadanSettings, type RamadanSettings } from './ramadan-setup';

export interface RamadanShare {
  /** The person whose settings make the plan (seed for the plan). */
  planUser: string | null;
  /** That person's settings; null when nobody in the household has set up Ramadan. */
  settings: RamadanSettings | null;
  /** True when the plan comes from someone else in the household. */
  shared: boolean;
  /** Their name, for "Shared by …". */
  sharedBy: string | null;
  /** Every household member's allergies, together. */
  allergies: string[];
  /** Has anyone in the household answered the allergy question? */
  answered: boolean;
}

type Rpc = { rpc: (fn: string) => PromiseLike<{ data: unknown; error: { message: string } | null }> };

/** The household's plan, or null where the function is not there yet (then each person plans alone). */
export async function loadRamadanShare(supabase: unknown): Promise<RamadanShare | null> {
  const { data, error } = await (supabase as Rpc).rpc('household_ramadan_share');
  if (error || !data || typeof data !== 'object') return null;
  const d = data as Record<string, unknown>;
  const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && !!x.trim()) : []);
  return {
    planUser: typeof d.planUser === 'string' ? d.planUser : null,
    settings: d.settings && typeof d.settings === 'object' ? readRamadanSettings(d.settings as Record<string, unknown>) : null,
    shared: d.shared === true,
    sharedBy: typeof d.sharedBy === 'string' && d.sharedBy.trim() ? d.sharedBy.trim() : null,
    allergies: list(d.allergies),
    answered: d.answered === true,
  };
}

/** Allergies for the plan: the person's own plus everyone else's in the household (never fewer). */
export function householdAllergies(own: string[], share: RamadanShare | null): string[] {
  const seen = new Map<string, string>();
  for (const a of [...own, ...(share?.allergies ?? [])]) {
    const key = a.trim().toLowerCase();
    if (key && !seen.has(key)) seen.set(key, a.trim());
  }
  return Array.from(seen.values());
}
