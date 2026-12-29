// GENERATED from features/ramadan/ramadan-family.ts by mobile/scripts/sync-shared.mjs — do not edit here.
/**
 * Sister or brother (optional, private), the family's one Quran goal, the odd nights
 * and the Eid list. Shared by the website and the app (sync-shared.mjs).
 */
export type Gender = 'sister' | 'brother' | null;

export const QURAN_PAGES = 604;
export const KHATMA_CHOICES = [1, 2, 3] as const;
export const PAGE_STEPS = [1, 5, 20] as const;

export interface QuranGoal {
  khatmas: number;
  pages: number;
  people: number;
}

type Result = { data: unknown; error: { message: string } | null };
type Db = {
  rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<Result>;
  from: (t: string) => {
    select: (c: string) => {
      maybeSingle: () => PromiseLike<Result>;
      eq: (col: string, v: number) => { eq: (col: string, v: number) => { maybeSingle: () => PromiseLike<Result> } };
    };
    upsert: (row: unknown, o: { onConflict: string }) => PromiseLike<{ error: { message: string } | null }>;
  };
};
const check = (r: { error: { message: string } | null }) => {
  if (r.error) throw new Error(r.error.message);
};

export async function loadGender(supabase: unknown): Promise<Gender> {
  const { data } = await (supabase as Db).from('ramadan_me').select('gender').maybeSingle();
  const g = (data as { gender?: string } | null)?.gender;
  return g === 'sister' || g === 'brother' ? g : null;
}

export async function saveGender(supabase: unknown, gender: Gender): Promise<void> {
  check(await (supabase as Db).from('ramadan_me').upsert({ gender, updated_at: new Date().toISOString() }, { onConflict: 'user_id' }));
}

export async function loadQuranGoal(supabase: unknown, year: number): Promise<QuranGoal> {
  const r = await (supabase as Db).rpc('household_quran_goal', { p_year: year });
  check(r);
  const d = (r.data ?? {}) as Partial<QuranGoal>;
  return { khatmas: Number(d.khatmas) || 0, pages: Number(d.pages) || 0, people: Number(d.people) || 1 };
}

export async function setQuranGoal(supabase: unknown, year: number, khatmas: number): Promise<void> {
  check(await (supabase as Db).rpc('set_household_quran_goal', { p_year: year, p_khatmas: khatmas }));
}

/** Adds (or takes back) pages on your own day in the Ramadan tracker. */
export async function addQuranPages(supabase: unknown, year: number, day: number, pages: number): Promise<void> {
  const db = supabase as Db;
  const current = await db.from('ramadan_days').select('quran_pages').eq('hijri_year', year).eq('day', day).maybeSingle();
  check(current);
  const had = Number((current.data as { quran_pages?: number } | null)?.quran_pages) || 0;
  check(
    await db.from('ramadan_days').upsert(
      { hijri_year: year, day, quran_pages: Math.max(0, had + pages), updated_at: new Date().toISOString() },
      { onConflict: 'user_id,hijri_year,day' }
    )
  );
}

/**
 * A night comes before its day: the evening of day 20 is the night of the 21st.
 * Returns 21, 23, 25, 27 or 29 on the evenings that begin those nights.
 */
export function oddNightTonight(ramadanDay: number): number | null {
  const night = ramadanDay + 1;
  return night >= 21 && night <= 29 && night % 2 === 1 ? night : null;
}

export const ODD_NIGHT_PLAN: { icon: 'book' | 'heart' | 'gift' | 'star'; title: string }[] = [
  { icon: 'book', title: 'Read what you can of the Quran, with Surat al-Qadr' },
  { icon: 'heart', title: 'The dua of Laylat al-Qadr, again and again' },
  { icon: 'gift', title: 'Give something tonight, even a little' },
  { icon: 'star', title: 'One quiet moment together: each one makes a dua' },
];

export const EID_LIST: { id: string; title: string }[] = [
  { id: 'fitr', title: 'Zakat al-Fitr, before the Eid prayer' },
  { id: 'clothes', title: 'Clothes for Eid' },
  { id: 'gifts', title: 'Gifts for the children' },
  { id: 'sweets', title: 'Eid sweets and breakfast' },
  { id: 'calls', title: 'Family to visit or call' },
];
