'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { tr } from '@/lib/i18n';
import { cn } from '@/lib/utils';

/** Everything about food in one place: these tabs sit at the top of every Kitchen page. */
const TABS = [
  { href: '/dashboard/kitchen', label: 'Today' },
  { href: '/dashboard/meals', label: 'Meal plan' },
  { href: '/dashboard/recipes', label: 'Recipes' },
  { href: '/dashboard/shopping', label: 'Shopping' },
  { href: '/dashboard/pantry', label: 'Pantry' },
];

export function KitchenTabs() {
  const pathname = usePathname();
  const active = (href: string) => (href === '/dashboard/kitchen' ? pathname === href : pathname.startsWith(href));
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pt-4 sm:px-6">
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
