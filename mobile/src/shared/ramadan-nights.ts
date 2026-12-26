// GENERATED from features/ramadan/ramadan-nights.ts by mobile/scripts/sync-shared.mjs — do not edit here.
/**
 * The 30-night Ramadan kitchen challenge: the family ticks each night they cooked
 * their planned iftar. Saved in ramadan_nights (one row per night, private to them).
 */

type Db = {
  from: (t: string) => {
    select: (c: string) => { in: (col: string, v: string[]) => PromiseLike<{ data: { night: string }[] | null; error: { message: string } | null }> };
    insert: (row: unknown) => PromiseLike<{ error: { message: string } | null }>;
    delete: () => { eq: (col: string, v: string) => PromiseLike<{ error: { message: string } | null }> };
  };
};

/** The nights of this Ramadan already ticked. */
export async function loadRamadanNights(supabase: unknown, dates: string[]): Promise<Set<string>> {
  if (!dates.length) return new Set();
  const { data, error } = await (supabase as Db).from('ramadan_nights').select('night').in('night', dates);
  if (error) throw new Error(error.message);
  return new Set((data ?? []).map((r) => r.night));
}

/** Ticks (or unticks) one night. */
export async function setRamadanNight(supabase: unknown, night: string, done: boolean): Promise<void> {
  const db = (supabase as Db).from('ramadan_nights');
  const { error } = done ? await db.insert({ night }) : await db.delete().eq('night', night);
  if (error && !/duplicate/i.test(error.message)) throw new Error(error.message);
}

/** Nights in a row up to today (or yesterday, when today is not ticked yet). */
export function nightsInARow(dates: string[], done: Set<string>, today: string): number {
  let i = dates.indexOf(today);
  if (i < 0) return 0;
  if (!done.has(dates[i])) i--;
  let n = 0;
  while (i >= 0 && done.has(dates[i])) {
    n++;
    i--;
  }
  return n;
}
