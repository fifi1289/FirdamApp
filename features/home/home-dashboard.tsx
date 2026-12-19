'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ChefHat, ChevronDown, HeartHandshake, Moon, ShoppingCart, Utensils } from 'lucide-react';

import { AppShell } from '@/components/layout/app-shell';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/components/auth/auth-provider';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { firstNameFor } from '@/lib/auth/display-name';
import { useSavedLocation } from '@/lib/geo/location';
import {
  computeCurrentPrayer,
  fetchPrayerDay,
  format12h,
  formatRelative,
  usePrayerSettings,
  type PrayerDay,
} from '@/lib/prayer/prayer';
import { TodayCookingCard } from '@/features/home/today-cooking-card';
import { WOMEN_NETWORK_OPEN } from '@/features/women/women-network';
import { MAIN_MODULE_IDS, VISIBLE_MODULE_GROUPS, lifeModules, mainModules } from '@/features/modules/module-config';
import { ModuleCard } from '@/features/modules/module-card';
import { normalizePlan, type MockMeal } from '@/features/meals/meal-plan-generator';
import { isoDate } from '@/features/quran/quran-reading';
import { locale, tr, trn } from '@/lib/i18n';
import { hijriMonthLabel } from '@/lib/prayer/prayer';

interface Snapshot {
  meals: MockMeal[];
  groceriesLeft: number;
  joinedWomen: boolean;
}

function greeting(now: Date): string {
  const h = now.getHours();
  if (h < 12) return tr('Good morning');
  if (h < 18) return tr('Good afternoon');
  return tr('Good evening');
}

function Tile({
  href,
  icon: Icon,
  label,
  value,
  sub,
  children,
}: {
  href: string;
  icon: typeof Moon;
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <Link href={href} className="group">
      <Card className="h-full transition-all duration-200 group-hover:-translate-y-0.5 group-hover:border-primary/30 group-hover:shadow-md">
        <CardContent className="p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-muted-foreground">{trn(label)}</p>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Icon className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 font-display text-2xl font-bold tracking-tight text-foreground">{value}</div>
          {sub && <div className="mt-1 text-xs text-muted-foreground">{trn(sub)}</div>}
          {children}
        </CardContent>
      </Card>
    </Link>
  );
}

/**
 * Home keeps three things up front, so families aren't overwhelmed: the meal
 * plan, recipes and the pantry (with the shopping list). The next prayer is one
 * line in the greeting; everything else waits under "More in Firdam".
 */
export function HomeDashboard() {
  const supabase = createSupabaseBrowserClient();
  const { user } = useAuth();
  const { location } = useSavedLocation();
  const { settings, ready: settingsReady } = usePrayerSettings();
  const [now, setNow] = useState(() => new Date());
  const [prayer, setPrayer] = useState<PrayerDay | null>(null);
  const [snap, setSnap] = useState<Snapshot | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!location || !settingsReady) return;
    fetchPrayerDay(location.latitude, location.longitude, settings)
      .then(setPrayer)
      .catch(() => setPrayer(null));
  }, [location, settings, settingsReady]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const today = isoDate();
      const [plans, groceries, women] = await Promise.all([
        supabase.from('meal_plans').select('plan_data').order('created_at', { ascending: false }).limit(1),
        supabase.from('grocery_items').select('id').eq('checked', false),
        user ? supabase.from('women_network').select('id').eq('user_id', user.id).limit(1) : Promise.resolve({ data: [] as { id: string }[] }),
      ]);
      if (cancelled) return;
      let meals: MockMeal[] = [];
      const record = plans.data?.[0];
      if (record) {
        const plan = normalizePlan(record.plan_data as Record<string, unknown>);
        meals = plan.days.find((day) => day.date === today)?.meals ?? [];
      }
      setSnap({ meals, groceriesLeft: groceries.data?.length ?? 0, joinedWomen: !!women.data?.length });
    })();
    return () => {
      cancelled = true;
    };
  }, [supabase, user]);

  const current = prayer ? computeCurrentPrayer(prayer.timings, now) : null;
  const name = user ? firstNameFor(user) : '';
  const isFriday = now.getDay() === 5;
  const [moreOpen, setMoreOpen] = useState(false);

  return (
    <AppShell>
      {/* Greeting, with the next prayer in one line */}
      <Card className="overflow-hidden">
        <div className="bg-girih relative bg-gradient-to-br from-brand-espresso via-brand-dark to-brand-mid p-6 text-brand-linen md:p-8">
          <p className="font-arabic text-lg text-brand-gold" lang="ar" dir="rtl">
            السَّلَامُ عَلَيْكُمْ
          </p>
          <h1 className="mt-2 font-display text-2xl font-bold md:text-3xl">
            {greeting(now)}{name ? `, ${name}` : ''}
          </h1>
          <p className="mt-1 text-sm text-brand-linen/80">
            {now.toLocaleDateString(locale(), { weekday: 'long', month: 'long', day: 'numeric' })}
            {prayer && (
              <>
                {' · '}
                {trn(prayer.hijri.day)} {hijriMonthLabel(prayer.hijri)} {trn(prayer.hijri.year)} {tr('AH')}
              </>
            )}
          </p>
          <Link
            href="/dashboard/prayer-times"
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm font-medium text-brand-linen transition-colors hover:bg-white/15"
          >
            <Moon className="h-4 w-4 text-brand-gold" />
            {current && prayer
              ? tr('Next prayer: {0} at {1}', [
                  current.nextKey === 'Dhuhr' && isFriday ? tr('Jumu\'ah') : trn(current.nextKey),
                  format12h(prayer.timings[current.nextKey]),
                ]) + ` · ${formatRelative(current.nextDate.getTime() - now.getTime())}`
              : location
                ? tr('Loading today’s prayer times…')
                : tr('Set your location to see prayer times.')}
          </Link>
        </div>
      </Card>

      {/* Women helping women: the new project, while it gathers sisters */}
      {WOMEN_NETWORK_OPEN && (
      <Link
        href="/women"
        className="mt-5 flex items-center gap-4 rounded-2xl border border-primary/25 bg-primary/5 p-5 transition-colors hover:border-primary/50"
      >
        <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          <HeartHandshake className="h-5 w-5" />
        </span>
        <div className="flex-1">
          <p className="font-semibold text-foreground">
            {tr('Women helping women')} <span className="ms-1 rounded-full bg-brand-gold/25 px-2 py-0.5 text-xs font-semibold">{tr('Coming soon')}</span>
          </p>
          <p className="text-sm text-muted-foreground">
            {snap?.joinedWomen
              ? tr('You’re on the list. Tap to change your answer.')
              : tr('Looking for work, or need help with your business? Join the list.')}
          </p>
        </div>
        <ArrowRight className="h-5 w-5 text-primary" />
      </Link>
      )}

      {/* Today in the kitchen */}
      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Tile
          href="/dashboard/meals"
          icon={Utensils}
          label={tr('Today\'s meals')}
          value={snap ? (snap.meals.length ? tr('{0} planned', [snap.meals.length]) : tr('Not planned')) : '—'}
          sub={
            snap?.meals.length ? (
              <span className="line-clamp-1">{snap.meals.map((m) => tr(m.name)).join(' · ')}</span>
            ) : (
              tr('Plan halal meals for the week')
            )
          }
        />
        <Tile
          href="/dashboard/shopping"
          icon={ShoppingCart}
          label={tr('Groceries to buy')}
          value={snap ? snap.groceriesLeft : '—'}
          sub={snap?.groceriesLeft ? tr('items on your lists') : tr('Your lists are clear')}
        />
      </div>

      <TodayCookingCard />

      <Link
        href="/dashboard/recipes?tab=cook"
        className="bg-girih mt-5 flex items-center gap-4 rounded-2xl border border-brand-gold/40 bg-gradient-to-r from-brand-gold/15 to-transparent p-5 transition-colors hover:border-brand-gold"
      >
        <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-dark to-brand-gold text-white">
          <ChefHat className="h-5 w-5" />
        </span>
        <div className="flex-1">
          <p className="font-semibold text-foreground">{tr('What can I cook tonight?')}</p>
          <p className="text-sm text-muted-foreground">
            {tr('Type what’s in your fridge — chicken, tomato, eggs — and get halal recipes you can make now.')}
          </p>
        </div>
        <ArrowRight className="h-5 w-5 text-primary" />
      </Link>

      {/* The three main things */}
      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {mainModules.map((m) => (
          <ModuleCard key={m.id} module={m} />
        ))}
      </div>

      {/* Everything else, folded away */}
      <section className="mt-10">
        <button
          type="button"
          onClick={() => setMoreOpen((o) => !o)}
          aria-expanded={moreOpen}
          className="flex w-full items-center justify-between rounded-2xl border border-border bg-card px-5 py-4 text-start transition-colors hover:border-primary/30"
        >
          <span>
            <span className="block font-semibold text-foreground">{tr('More in Firdam')}</span>
            <span className="block text-sm text-muted-foreground">{tr('Prayer times, Quran, calendar, finance and more')}</span>
          </span>
          <ChevronDown className={moreOpen ? 'h-5 w-5 rotate-180 text-primary transition-transform' : 'h-5 w-5 text-primary transition-transform'} />
        </button>
        {moreOpen && (
          <div className="mt-6 space-y-8">
            {VISIBLE_MODULE_GROUPS.map((group) => {
              const mods = lifeModules.filter((m) => m.group === group && !MAIN_MODULE_IDS.has(m.id));
              if (mods.length === 0) return null;
              return (
                <section key={group}>
                  <h2 className="mb-3 text-lg font-semibold tracking-tight text-foreground">{trn(group)}</h2>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {mods.map((m) => (
                      <ModuleCard key={m.id} module={m} />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </section>

      <div className="mt-10 flex justify-center">
        <Button asChild variant="ghost" size="sm" className="text-muted-foreground">
          <Link href="/support">{tr('Need help? Visit support')}</Link>
        </Button>
      </div>
    </AppShell>
  );
}
