import type { LifeModule, ModuleGroup, ModuleIconName } from '@/types';
import {
  Archive,
  BookOpen,
  ChefHat,
  GraduationCap,
  Handshake,
  HeartPulse,
  Plane,
  Signpost,
  Store,
  Sun,
  Sunrise,
  CalendarHeart,
  ListChecks,
  MapPin,
  Moon,
  MoonStar,
  ShoppingCart,
  Users,
  Utensils,
  Wallet,
  type LucideIcon,
} from 'lucide-react';

export const moduleIconMap: Record<ModuleIconName, LucideIcon> = {
  moon: Moon,
  'moon-star': MoonStar,
  users: Users,
  wallet: Wallet,
  'map-pin': MapPin,
  'shopping-cart': ShoppingCart,
  'book-open': BookOpen,
  archive: Archive,
  utensils: Utensils,
  'calendar-heart': CalendarHeart,
  'list-checks': ListChecks,
  'chef-hat': ChefHat,
  'graduation-cap': GraduationCap,
  'heart-pulse': HeartPulse,
  handshake: Handshake,
  sun: Sun,
  plane: Plane,
  signpost: Signpost,
  store: Store,
  sunrise: Sunrise,
};

export const MODULE_GROUPS: ModuleGroup[] = ['Halal living', 'Faith', 'Family', 'Community & travel', 'Money'];

/** Every module Firdam has, including ones hidden for the launch. */
export const allModules: LifeModule[] = [
  {
    id: 'halal-places',
    name: 'Halal Places',
    description:
      'Find halal grocers, butchers, restaurants and mosques near you — anywhere in the world.',
    status: 'active',
    accent: 'from-brand-dark to-brand-light',
    icon: 'map-pin',
    href: '/dashboard/halal-places',
    group: 'Halal living',
  },
  {
    id: 'recipes',
    name: 'Recipes',
    description: 'Halal recipes from around the Muslim world — browse, save, scale and cook.',
    status: 'active',
    accent: 'from-brand-mid to-brand-light',
    icon: 'chef-hat',
    href: '/dashboard/recipes',
    group: 'Halal living',
  },
  {
    id: 'meals',
    name: 'Meal Planner',
    description: 'Plan wholesome halal meals for the whole family, built around your pantry.',
    status: 'active',
    accent: 'from-brand-dark to-brand-mid',
    icon: 'utensils',
    href: '/dashboard/meals',
    group: 'Halal living',
  },
  {
    id: 'shopping',
    name: 'Shopping',
    description:
      'Smart shopping lists filled straight from your meal plan, minus what you already have.',
    status: 'active',
    accent: 'from-brand-mid to-brand-light',
    icon: 'shopping-cart',
    href: '/dashboard/shopping',
    group: 'Halal living',
  },
  {
    id: 'services',
    name: 'Services',
    description: 'Trusted Muslim-owned local services: renovation, cleaning, accountants, lawyers, catering, Hajj & Umrah and more.',
    status: 'active',
    accent: 'from-brand-mid to-brand-light',
    icon: 'handshake',
    href: '/dashboard/services',
    group: 'Halal living',
  },
  {
    id: 'pantry',
    name: 'Pantry',
    description: 'Track what is in your kitchen, spot what is expiring, and reduce waste.',
    status: 'active',
    accent: 'from-brand-dark to-brand-mid',
    icon: 'archive',
    href: '/dashboard/pantry',
    group: 'Halal living',
  },
  {
    id: 'prayer-times',
    name: 'Prayer',
    description: 'Accurate daily prayer times, the Qibla direction, and a monthly timetable.',
    status: 'active',
    accent: 'from-brand-dark to-brand-mid',
    icon: 'moon',
    href: '/dashboard/prayer-times',
    group: 'Faith',
  },
  {
    id: 'ramadan',
    name: 'Ramadan',
    description: 'Iftar and suhoor, Ramadan shopping, a fasting tracker and your Quran goal.',
    status: 'active',
    accent: 'from-brand-mid to-brand-light',
    icon: 'moon-star',
    href: '/dashboard/ramadan',
    group: 'Faith',
  },
  {
    id: 'quran',
    name: 'Quran & Duas',
    description: 'Daily duas for every moment and a gentle tracker for your Quran reading.',
    status: 'active',
    accent: 'from-brand-dark to-brand-light',
    icon: 'book-open',
    href: '/dashboard/quran',
    group: 'Faith',
  },
  {
    id: 'learning',
    name: 'Learning',
    description: 'Learn Quran, tajweed, Arabic, hadith and more with trusted teachers and Islamic schools.',
    status: 'active',
    accent: 'from-brand-dark to-brand-mid',
    icon: 'graduation-cap',
    href: '/dashboard/learning',
    group: 'Faith',
  },
  {
    id: 'fasting',
    name: 'Fasting',
    description: 'The Sunnah fasts coming up and the fasts to make up, with suhoor reminders.',
    status: 'active',
    accent: 'from-brand-mid to-brand-dark',
    icon: 'sunrise',
    href: '/dashboard/fasting',
    group: 'Faith',
  },
  {
    id: 'zakat',
    name: 'Zakat',
    description: 'Zakat al-mal and zakat al-fitr, worked out step by step.',
    status: 'active',
    accent: 'from-brand-mid to-brand-light',
    icon: 'wallet',
    href: '/dashboard/zakat',
    group: 'Faith',
  },
  {
    id: 'family',
    name: 'Family',
    description: 'Secure profiles for everyone in your household.',
    status: 'active',
    accent: 'from-brand-dark to-brand-light',
    icon: 'users',
    href: '/dashboard/family',
    group: 'Family',
  },
  {
    id: 'calendar',
    name: 'Family Calendar',
    description: 'Eid, Aqiqah, Nikah, school events and appointments — one shared calendar.',
    status: 'active',
    accent: 'from-brand-mid to-brand-light',
    icon: 'calendar-heart',
    href: '/dashboard/calendar',
    group: 'Family',
  },
  {
    id: 'planner',
    name: 'Planner',
    description: 'Household tasks and personal goals, organised around your day.',
    status: 'active',
    accent: 'from-brand-dark to-brand-mid',
    icon: 'list-checks',
    href: '/dashboard/planner',
    group: 'Family',
  },
  {
    id: 'health',
    name: 'Health',
    description: 'Healthy and sunnah habits, plus appointments, vaccinations and allergies.',
    status: 'planned',
    accent: 'from-brand-mid to-brand-light',
    icon: 'heart-pulse',
    href: '/dashboard/health',
    group: 'Family',
  },
  {
    id: 'community',
    name: 'Community',
    description: 'Halaqas, iftars, Eid prayers and fundraisers happening near you.',
    status: 'active',
    accent: 'from-brand-dark to-brand-light',
    icon: 'handshake',
    href: '/dashboard/community',
    group: 'Community & travel',
  },
  {
    id: 'travel',
    name: 'Travel',
    description: 'Plan halal-friendly trips, Umrah and Hajj, and find trusted travel agencies.',
    status: 'active',
    accent: 'from-brand-mid to-brand-light',
    icon: 'plane',
    href: '/dashboard/travel',
    group: 'Community & travel',
  },
  {
    id: 'weekend',
    name: 'Weekend',
    description: 'A program for your weekend, at home or out, with every prayer on time: real places, halal food, recipes and a budget.',
    status: 'planned',
    accent: 'from-brand-mid to-brand-light',
    icon: 'sun',
    href: '/dashboard/weekend',
    group: 'Community & travel',
  },
  {
    id: 'newcomer',
    name: 'Newcomer',
    description: 'Your first year in a new country, step by step: shared with your family, with free help, discounts and deals.',
    status: 'active',
    accent: 'from-brand-dark to-brand-light',
    icon: 'signpost',
    href: '/dashboard/newcomer',
    group: 'Community & travel',
  },
  {
    id: 'directory',
    name: 'Directory',
    description: 'Trusted Muslim businesses — Umrah operators, tutors, caterers, Islamic finance.',
    status: 'active',
    accent: 'from-brand-dark to-brand-mid',
    icon: 'store',
    href: '/dashboard/directory',
    group: 'Community & travel',
  },
  {
    id: 'finance',
    name: 'Finance',
    description: 'Monthly budget, expenses, savings goals, sadaqah and a zakat calculator.',
    status: 'active',
    accent: 'from-brand-mid to-brand-light',
    icon: 'wallet',
    href: '/dashboard/finance',
    group: 'Money',
  },
];

/**
 * Hidden until after launch: unfinished, or only useful once many families use
 * Firdam. Their pages still exist; they are just not shown in menus or lists.
 * Remove an id here to bring a module back.
 */
export const HIDDEN_MODULE_IDS = new Set([
  'planner', 'health', 'community', 'travel', 'directory', 'newcomer',
  // Until Ramadan (see the plan): unused, or folded into Ramadan (Quran & duas); zakat has its own page.
  'calendar', 'halal-places', 'services', 'weekend', 'finance', 'quran',
]);

/** The modules shown in menus, the home page and the landing page. */
export const lifeModules: LifeModule[] = allModules.filter((m) => !HIDDEN_MODULE_IDS.has(m.id));

/** The three things on Home and at the top of the menu (the shopping list goes with the pantry). Everything else sits under "More". */
export const MAIN_MODULE_IDS = new Set(['meals', 'recipes', 'pantry', 'shopping']);

/** The main modules, in the order they are shown. */
export const mainModules: LifeModule[] = ['meals', 'recipes', 'pantry', 'shopping']
  .map((id) => lifeModules.find((m) => m.id === id))
  .filter((m): m is LifeModule => !!m);

/** Kitchen: one door to the meal plan, recipes, pantry and shopping (its tabs). */
export const KITCHEN_MODULE: LifeModule = {
  id: 'kitchen',
  name: 'Kitchen',
  description: 'Your meal plan, recipes, pantry and shopping list in one place.',
  status: 'active',
  accent: 'from-brand-dark to-brand-mid',
  icon: 'utensils',
  href: '/dashboard/kitchen',
  group: 'Halal living',
};

/** Home: Kitchen first, then Ramadan, then the other sections. */
export const HOME_MODULES: LifeModule[] = [
  KITCHEN_MODULE,
  ...['ramadan'].map((id) => lifeModules.find((m) => m.id === id)).filter((m): m is LifeModule => !!m),
  ...lifeModules.filter((m) => !MAIN_MODULE_IDS.has(m.id) && m.id !== 'ramadan'),
];

/** Groups that still have a visible module. */
export const VISIBLE_MODULE_GROUPS: ModuleGroup[] = MODULE_GROUPS.filter((g) => lifeModules.some((m) => m.group === g));

export function getModuleById(id: string) {
  return allModules.find((m) => m.id === id);
}

export const activeModules = lifeModules.filter((m) => m.status === 'active');
export const betaModules = lifeModules.filter((m) => m.status === 'beta');
