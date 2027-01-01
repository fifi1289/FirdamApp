import {
  CalendarDays,
  ChefHat,
  Compass,
  ShieldCheck,
  ShoppingCart,
  Sunrise,
} from 'lucide-react';
import { tr } from '@/lib/i18n';

const features = [
  {
    icon: ChefHat,
    title: 'Meals for the whole family',
    description:
      'Halal recipes from around the Muslim world and a meal plan that follows your family’s tastes and allergies.',
  },
  {
    icon: CalendarDays,
    title: 'Ramadan, week by week',
    description:
      'Choose your suhoor and iftar dishes, plan one week at a time, prepare for iftar guests and follow your Quran goal.',
  },
  {
    icon: ShoppingCart,
    title: 'One shopping list',
    description:
      'The ingredients from your plan go to your list, and the pantry shows what you already have at home.',
  },
  {
    icon: Compass,
    title: 'Prayer and Qibla',
    description:
      'Daily prayer times for your calculation method, a monthly timetable and the Qibla direction.',
  },
  {
    icon: Sunrise,
    title: 'Fasting and zakat',
    description:
      'See the Sunnah fasts coming up, count the fasts to make up, and work out your zakat step by step.',
  },
  {
    icon: ShieldCheck,
    title: 'Private by design',
    description:
      'Your family’s data is protected with row-level security, never sold, and yours to export at any time.',
  },
];

export function Features() {
  return (
    <section id="features" className="border-b border-border/60 py-20 md:py-28">
      <div className="container">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold uppercase tracking-wider text-primary">
            {tr('Features')}
          </p>
          <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-foreground md:text-4xl">
            {tr('Designed around Muslim family life')}
          </h2>
          <p className="mt-4 text-muted-foreground md:text-lg">
            {tr('One trusted app instead of a dozen disconnected ones.')}
          </p>
        </div>

        <div className="mt-14 grid grid-cols-1 gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="relative">
                <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-semibold text-foreground">
                  {tr(f.title)}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {tr(f.description)}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
