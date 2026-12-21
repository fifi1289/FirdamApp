'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { tr } from '@/lib/i18n';
import { cn } from '@/lib/utils';

/** Everything about food in one place: these tabs sit at the top of every Kitchen page. */
const TABS = [
  { href: '/dashboard/meals', label: 'Meal plan' },
  { href: '/dashboard/recipes', label: 'Recipes' },
  { href: '/dashboard/shopping', label: 'Shopping' },
  { href: '/dashboard/pantry', label: 'Pantry' },
];

/** Pages that belong to the Meal plan tab. */
const PLAN_PATHS = ['/dashboard/meals', '/dashboard/kitchen', '/dashboard/lunchbox'];

export function isKitchenPath(pathname: string) {
  return [...PLAN_PATHS, '/dashboard/recipes', '/dashboard/shopping', '/dashboard/pantry'].some((p) => pathname.startsWith(p));
}

export function KitchenTabs() {
  const pathname = usePathname();
  const active = (href: string) => (href === '/dashboard/meals' ? PLAN_PATHS.some((p) => pathname.startsWith(p)) : pathname.startsWith(href));
  return (
    <div className="mb-5">
      <nav aria-label={tr('Kitchen')} className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {TABS.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active(t.href) ? 'page' : undefined}
            className={cn(
              'flex h-10 shrink-0 items-center rounded-full border px-4 text-sm font-bold transition-colors',
              active(t.href) ? 'border-foreground bg-foreground text-background' : 'bg-card hover:bg-muted'
            )}
          >
            {tr(t.label)}
          </Link>
        ))}
      </nav>
    </div>
  );
}
