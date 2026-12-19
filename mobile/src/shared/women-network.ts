// GENERATED from features/women/women-network.ts by mobile/scripts/sync-shared.mjs — do not edit here.
// "Women helping women": shared by firdam.com and the app.

/**
 * Hidden until the legal answer comes back: no Home cards, and the page and app
 * screen are closed. Admin and the saved answers stay. Set to true to bring it back.
 */
export const WOMEN_NETWORK_OPEN = false;

export type WomenRole = 'work' | 'hire' | 'both';

export const WOMEN_ROLES: { id: WomenRole; label: string; hint: string }[] = [
  { id: 'work', label: 'I’m looking for work', hint: 'Work that suits your hijab or niqab, often from home' },
  { id: 'hire', label: 'I have a business and need help', hint: 'Find a sister to work with you' },
  { id: 'both', label: 'Both', hint: 'I can help, and I need help too' },
];

/** Skills a sister offers, or the help a business needs (English keys, translated on screen). */
export const WOMEN_SKILLS = [
  'Quran & Arabic tutoring',
  'School tutoring',
  'Sewing & tailoring',
  'Baking & cooking',
  'Design',
  'Social media',
  'Customer service',
  'Admin & data entry',
  'Translation',
  'Childcare',
  'Beauty & henna',
  'Accounting',
] as const;

export const WOMEN_NOTE_MAX = 500;
export const WOMEN_OTHER_MAX = 80;

export interface WomenAnswer {
  role: WomenRole;
  skills: string[];
  other_skill: string | null;
  country: string | null;
  online_ok: boolean;
  note: string | null;
  contact_ok: boolean;
}

/** What's missing before an answer can be saved (an English message), or null. */
export function womenProblem(a: Partial<WomenAnswer>): string | null {
  if (!a.role) return 'Choose what you are looking for.';
  if (!(a.skills?.length || a.other_skill?.trim())) return 'Choose at least one skill, or write your own.';
  if (!a.country) return 'Choose your country.';
  if (!a.contact_ok) return 'Tick the box so we can email you when it opens.';
  return null;
}
