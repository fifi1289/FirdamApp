// GENERATED from features/kitchen-setup/setup-core.ts by mobile/scripts/sync-shared.mjs — do not edit here.
/**
 * The kitchen setup: nine short questions asked once, before any recipe.
 * Shared by the website and the app (copied by mobile/scripts/sync-shared.mjs).
 * Labels are English keys; the screens translate them with tr().
 */

export type Choice = { key: string; label: string; words?: string[] };

/** 1 · Who is eating. */
export type Family = { adults: number; children: number };

/** 2 · Allergies. Keys are the names in the allergens table, so the planner and filters understand them. */
export const ALLERGY_CHOICES: Choice[] = [
  { key: 'Tree Nuts', label: 'Nuts', words: ['nut', 'nuts', 'almond', 'walnut', 'cashew', 'pistachio', 'hazelnut', 'noix', 'amande', 'noisette', 'مكسرات', 'لوز', 'جوز'] },
  { key: 'Peanuts', label: 'Peanuts', words: ['peanut', 'arachide', 'cacahuète', 'cacahuete', 'فول سوداني'] },
  { key: 'Milk', label: 'Milk', words: ['milk', 'dairy', 'lactose', 'lait', 'laitier', 'حليب', 'لبن', 'ألبان', 'الألبان'] },
  { key: 'Eggs', label: 'Eggs', words: ['egg', 'eggs', 'oeuf', 'œuf', 'oeufs', 'œufs', 'بيض'] },
  { key: 'Gluten', label: 'Gluten', words: ['gluten', 'wheat', 'coeliac', 'celiac', 'blé', 'ble', 'غلوتين', 'جلوتين', 'قمح'] },
  { key: 'Sesame', label: 'Sesame', words: ['sesame', 'sésame', 'tahini', 'سمسم', 'طحينة'] },
  { key: 'Fish', label: 'Fish', words: ['fish', 'poisson', 'سمك'] },
  { key: 'Shellfish', label: 'Shellfish', words: ['shellfish', 'shrimp', 'prawn', 'crab', 'crustacé', 'fruits de mer', 'crevette', 'قشريات', 'جمبري', 'روبيان'] },
  { key: 'Soy', label: 'Soy', words: ['soy', 'soya', 'soja', 'صويا'] },
  { key: 'Mustard', label: 'Mustard', words: ['mustard', 'moutarde', 'خردل'] },
];

/** 3 · Foods you'd rather not eat. Words are matched in recipe ingredients. */
export const DISLIKE_CHOICES: Choice[] = [
  { key: 'liver', label: 'Liver and offal', words: ['liver', 'kidney', 'tripe', 'offal', 'foie', 'abats', 'tripes', 'كبد', 'كرشة', 'كرش'] },
  { key: 'mushrooms', label: 'Mushrooms', words: ['mushroom', 'champignon', 'فطر', 'مشروم'] },
  { key: 'eggplant', label: 'Eggplant', words: ['eggplant', 'aubergine', 'باذنجان'] },
  { key: 'okra', label: 'Okra', words: ['okra', 'gombo', 'بامية'] },
  { key: 'olives', label: 'Olives', words: ['olive', 'olives', 'زيتون'] },
  { key: 'coriander', label: 'Coriander', words: ['coriander', 'cilantro', 'coriandre', 'كزبرة'] },
  { key: 'spicy', label: 'Spicy food', words: ['spicy', 'chili', 'chilli', 'harissa', 'piment', 'épicé', 'epice', 'حار', 'هريسة', 'فلفل حار'] },
  { key: 'onion', label: 'Onion', words: ['onion', 'oignon', 'بصل'] },
  { key: 'lamb', label: 'Lamb', words: ['lamb', 'mutton', 'agneau', 'mouton', 'غنم', 'خروف', 'ضأن'] },
  { key: 'beef', label: 'Beef', words: ['beef', 'boeuf', 'bœuf', 'veau', 'بقر', 'لحم بقر'] },
  { key: 'fish', label: 'Fish', words: ['fish', 'salmon', 'tuna', 'sardine', 'poisson', 'saumon', 'thon', 'سمك', 'سلمون', 'تونة'] },
  { key: 'seafood', label: 'Seafood', words: ['shrimp', 'prawn', 'calamari', 'squid', 'mussel', 'crevette', 'calamar', 'moule', 'جمبري', 'روبيان', 'حبار'] },
  { key: 'beets', label: 'Beets', words: ['beet', 'beetroot', 'betterave', 'شمندر', 'بنجر'] },
  { key: 'peppers', label: 'Bell peppers', words: ['bell pepper', 'capsicum', 'poivron', 'فلفل رومي', 'فلفل حلو'] },
  { key: 'cheese', label: 'Strong cheese', words: ['blue cheese', 'roquefort', 'gorgonzola', 'fromage fort', 'جبن أزرق'] },
  { key: 'raisins', label: 'Raisins in savoury food', words: ['raisin', 'sultana', 'raisins secs', 'زبيب'] },
];

/** 4 · Cuisines, most cooked first. Keys are the names in the cuisines table. */
export const CUISINE_CHOICES: Choice[] = [
  'Moroccan', 'Algerian', 'Tunisian', 'Libyan', 'Egyptian', 'Lebanese', 'Syrian', 'Palestinian', 'Jordanian', 'Iraqi',
  'Saudi', 'Emirati', 'Kuwaiti', 'Qatari', 'Bahraini', 'Omani', 'Yemeni', 'Turkish', 'Iranian', 'Pakistani', 'Indian',
  'Bangladeshi', 'Afghan', 'Somali', 'Sudanese', 'Ethiopian', 'Senegalese', 'Nigerian', 'Malaysian', 'Indonesian',
  'Italian', 'French', 'Spanish', 'Greek', 'Mexican', 'American', 'British', 'Chinese', 'Japanese', 'Korean', 'Thai',
].map((c) => ({ key: c, label: c }));

/** 5 · Way of eating. Keys are the names in the dietary_preferences table. More than one may be picked. */
export const DIET_CHOICES: Choice[] = [
  { key: 'Everything', label: 'A bit of everything' },
  { key: 'Vegetarian', label: 'Vegetarian' },
  { key: 'Pescatarian', label: 'Fish but no meat' },
  { key: 'Vegan', label: 'Vegan' },
  { key: 'Low-carb', label: 'Fewer carbs' },
  { key: 'High-protein', label: 'More protein' },
  { key: 'Low-sugar', label: 'Less sugar' },
  { key: 'Low-sodium', label: 'Less salt' },
  { key: 'Low-cholesterol', label: 'Less cholesterol' },
  { key: 'Gluten-free', label: 'Gluten-free' },
  { key: 'Dairy-free', label: 'Dairy-free' },
];

/** 6 · Goals. */
export const GOAL_CHOICES: Choice[] = [
  { key: 'save_time', label: 'Save time on busy days', words: ['time', 'quick', 'fast', 'rapide', 'temps', 'وقت', 'سريع'] },
  { key: 'eat_healthier', label: 'Eat healthier', words: ['healthy', 'healthier', 'sain', 'santé', 'صحي'] },
  { key: 'lose_weight', label: 'Lose weight', words: ['weight', 'lose', 'slim', 'maigrir', 'poids', 'وزن', 'رجيم', 'تنحيف'] },
  { key: 'more_protein', label: 'More protein', words: ['protein', 'muscle', 'protéine', 'بروتين', 'عضل'] },
  { key: 'kids_eat_well', label: 'Help the kids eat well', words: ['kid', 'kids', 'child', 'children', 'enfant', 'enfants', 'أطفال', 'ولاد', 'أولاد'] },
  { key: 'save_money', label: 'Spend less on food', words: ['money', 'budget', 'cheap', 'argent', 'économ', 'ميزانية', 'فلوس', 'توفير'] },
  { key: 'less_waste', label: 'Waste less food', words: ['waste', 'gaspill', 'هدر'] },
  { key: 'cook_ahead', label: 'Cook ahead for the week', words: ['batch', 'ahead', 'meal prep', 'avance', 'مسبق', 'تحضير'] },
  { key: 'ramadan_ready', label: 'Be ready for Ramadan', words: ['ramadan', 'ramadhan', 'رمضان'] },
  { key: 'try_new', label: 'Try new dishes', words: ['new', 'variety', 'nouveau', 'variété', 'جديد', 'تنويع'] },
];

/** 7 · Meals to plan. Suhoor and iftar are planned during Ramadan only. */
export const MEAL_CHOICES: Choice[] = [
  { key: 'breakfast', label: 'Breakfast' },
  { key: 'brunch', label: 'Brunch' },
  { key: 'lunch', label: 'Lunch' },
  { key: 'dinner', label: 'Dinner' },
  { key: 'snack', label: 'Snack' },
  { key: 'dessert', label: 'Dessert' },
];
export const RAMADAN_MEAL_CHOICES: Choice[] = [
  { key: 'suhoor', label: 'Suhoor' },
  { key: 'iftar', label: 'Iftar' },
];

/** 8 · When you're busy. Days are 0 = Sunday … 6 = Saturday. Times are "HH:MM". */
export type Busy = {
  days: number[];
  leave: string;
  back: string;
  /** When the cook gets up and goes to bed: nothing is planned outside these hours. */
  wake?: string;
  sleep?: string;
  /** Other fixed things in the day (school run, sport, Quran class): no kitchen job during them. */
  activities?: Activity[];
};
export type Activity = { label: string; days: number[]; from: string; to: string };
export const ACTIVITY_CHOICES = ['School drop-off', 'School pick-up', 'Sport', 'Quran class', 'Work from home', 'Appointment'];
export const DEFAULT_WAKE = '06:30';
export const DEFAULT_SLEEP = '22:30';
/** A new activity, Monday to Friday, with sensible hours for the common ones. */
export function newActivity(label: string): Activity {
  const hours: Record<string, [string, string]> = {
    'School drop-off': ['07:45', '08:30'],
    'School pick-up': ['15:00', '15:45'],
    Sport: ['18:00', '19:00'],
    'Quran class': ['17:00', '18:00'],
    'Work from home': ['09:00', '17:00'],
    Appointment: ['10:00', '11:00'],
  };
  const [from, to] = hours[label] ?? ['17:00', '18:00'];
  return { label, days: [1, 2, 3, 4, 5], from, to };
}
export const COOK_AHEAD_CHOICES: Choice[] = [
  { key: 'yes', label: 'Yes' },
  { key: 'sometimes', label: 'Sometimes' },
  { key: 'no', label: 'No' },
];

/** 9 · When you like to cook. */
export type CookSlots = {
  morning: boolean;
  morningMinutes: number;
  whenHome: boolean;
  afterRest: boolean;
  restMinutes: number;
  evening: boolean;
  dayOff: boolean;
};
export const MORNING_MINUTES = [10, 15, 20];
export const REST_MINUTES = [30, 60, 90];

export type KitchenProfile = {
  family: Family;
  allergies: string[];
  allergiesNote: string;
  dislikes: string[];
  dislikesNote: string;
  cuisines: string[];
  diets: string[];
  goals: string[];
  goalsNote: string;
  meals: string[];
  ramadanMeals: string[];
  busy: Busy;
  cookAhead: string;
  cookSlots: CookSlots;
};

export const EMPTY_PROFILE: KitchenProfile = {
  family: { adults: 2, children: 0 },
  allergies: [],
  allergiesNote: '',
  dislikes: [],
  dislikesNote: '',
  cuisines: [],
  diets: [],
  goals: [],
  goalsNote: '',
  meals: ['breakfast', 'lunch', 'dinner'],
  ramadanMeals: ['suhoor', 'iftar'],
  busy: { days: [1, 2, 3, 4, 5], leave: '08:00', back: '17:00', wake: DEFAULT_WAKE, sleep: DEFAULT_SLEEP, activities: [] },
  cookAhead: 'sometimes',
  cookSlots: { morning: false, morningMinutes: 15, whenHome: true, afterRest: false, restMinutes: 60, evening: false, dayOff: true },
};

export const SETUP_STEPS = [
  'family', 'allergies', 'dislikes', 'cuisines', 'diets', 'goals', 'meals', 'busy', 'cookTimes',
] as const;
export type SetupStep = (typeof SETUP_STEPS)[number];

/** Lowercase, without accents, for matching typed words in English, French or Arabic. */
export function fold(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u064B-\u0652]/g, '').trim();
}

/**
 * The choices a person's own words point to, e.g. "pas de champignons ni d'aubergine"
 * → mushrooms, eggplant. Matching is on whole words from each choice's list, so
 * nothing is guessed; what isn't recognised stays as their note.
 */
export function choicesInText(text: string, choices: Choice[]): string[] {
  const t = ` ${fold(text).replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ')} `;
  if (!t.trim()) return [];
  const found: string[] = [];
  for (const c of choices) {
    const words = [c.label, ...(c.words ?? [])].map(fold);
    if (words.some((w) => w && (t.includes(` ${w} `) || t.includes(` ${w}s `) || (w.length > 4 && t.includes(` ${w}`))))) found.push(c.key);
  }
  return found;
}

/** Add the choices found in text to those already picked, without duplicates. */
export function withTextChoices(picked: string[], text: string, choices: Choice[]): string[] {
  return Array.from(new Set([...picked, ...choicesInText(text, choices)]));
}

/** "08:00" → minutes after midnight. */
export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

/** Minutes after midnight → "HH:MM", wrapping past midnight. */
export function fromMinutes(min: number): string {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** Move a "HH:MM" time by a number of minutes (the +/− buttons use 30). */
export function shiftTime(hhmm: string, by: number): string {
  return fromMinutes(toMinutes(hhmm) + by);
}

/** "17:30" → "5:30 pm" (en) or "17 h 30" (fr) or "17:30" (ar). */
export function formatTime(hhmm: string, lang: string): string {
  const total = toMinutes(hhmm);
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (lang === 'fr') return `${h} h ${String(m).padStart(2, '0')}`;
  if (lang === 'ar') return `${h}:${String(m).padStart(2, '0')}`;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}

/** What the meal planner reads: meal_preferences stays the single place for allergies, diets and cuisines. */
export function toMealPreferences(p: KitchenProfile) {
  const meals = p.meals.filter((m) => ['breakfast', 'lunch', 'dinner', 'snack'].includes(m));
  const cuisines = p.cuisines;
  return {
    meal_types: meals.length ? meals : ['dinner'],
    dietary_preferences: p.diets.filter((d) => d !== 'Everything'),
    allergies: p.allergies,
    cuisine_preferences: cuisines.length ? Object.fromEntries(meals.map((m) => [m, cuisines])) : {},
  };
}

/** The row saved in kitchen_profiles. */
export function toRow(p: KitchenProfile) {
  return {
    adults: p.family.adults,
    children: p.family.children,
    allergies_note: p.allergiesNote.trim() || null,
    dislikes: p.dislikes,
    dislikes_note: p.dislikesNote.trim() || null,
    goals: p.goals,
    goals_note: p.goalsNote.trim() || null,
    meals: p.meals,
    ramadan_meals: p.ramadanMeals,
    busy: p.busy,
    cook_ahead: p.cookAhead,
    cook_slots: p.cookSlots,
  };
}

type Row = Partial<ReturnType<typeof toRow>> & Record<string, unknown>;

/** Back from kitchen_profiles (plus allergies, diets and cuisines from meal_preferences). */
export function fromRows(row: Row | null, prefs: { allergies?: string[] | null; dietary_preferences?: string[] | null; cuisine_preferences?: Record<string, string[]> | null } | null): KitchenProfile {
  const cuisines = Array.from(new Set(Object.values(prefs?.cuisine_preferences ?? {}).flat()));
  return {
    family: { adults: Number(row?.adults ?? EMPTY_PROFILE.family.adults), children: Number(row?.children ?? 0) },
    allergies: prefs?.allergies ?? [],
    allergiesNote: (row?.allergies_note as string) ?? '',
    dislikes: (row?.dislikes as string[]) ?? [],
    dislikesNote: (row?.dislikes_note as string) ?? '',
    cuisines,
    diets: prefs?.dietary_preferences ?? [],
    goals: (row?.goals as string[]) ?? [],
    goalsNote: (row?.goals_note as string) ?? '',
    meals: (row?.meals as string[]) ?? EMPTY_PROFILE.meals,
    ramadanMeals: (row?.ramadan_meals as string[]) ?? EMPTY_PROFILE.ramadanMeals,
    busy: { ...EMPTY_PROFILE.busy, ...((row?.busy as Busy) ?? {}) },
    cookAhead: (row?.cook_ahead as string) ?? EMPTY_PROFILE.cookAhead,
    cookSlots: { ...EMPTY_PROFILE.cookSlots, ...((row?.cook_slots as CookSlots) ?? {}) },
  };
}

/** Can the person go on from this step? Only cuisines needs an answer (at least one). */
export function stepReady(step: SetupStep, p: KitchenProfile): boolean {
  if (step === 'family') return p.family.adults + p.family.children > 0;
  if (step === 'cuisines') return p.cuisines.length > 0;
  if (step === 'meals') return p.meals.length + p.ramadanMeals.length > 0;
  if (step === 'cookTimes') return p.cookSlots.morning || p.cookSlots.whenHome || p.cookSlots.afterRest || p.cookSlots.evening || p.cookSlots.dayOff;
  return true;
}

/** Recipes to keep away from because of dislikes: true when an ingredient matches a disliked food. */
export function dislikedIngredient(ingredients: string[], dislikes: string[]): string | null {
  const text = ` ${ingredients.map(fold).join(' | ')} `;
  for (const key of dislikes) {
    const c = DISLIKE_CHOICES.find((d) => d.key === key);
    if (!c) continue;
    for (const w of c.words ?? []) {
      const f = fold(w);
      if (f && new RegExp(`(^|[^\\p{L}])${f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'u').test(text)) return c.label;
    }
  }
  return null;
}

export const WEEKDAYS = [1, 2, 3, 4, 5, 6, 0];
export const WEEKDAY_SHORT: Record<number, string> = { 0: 'Sun', 1: 'Mon', 2: 'Tue', 3: 'Wed', 4: 'Thu', 5: 'Fri', 6: 'Sat' };
