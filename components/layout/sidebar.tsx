'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ChefHat,
  ChevronDown,
  Crown,
  LayoutDashboard,
  LifeBuoy,
  Settings,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';

import { cn } from '@/lib/utils';
import { Logo } from '@/components/brand/logo';
import { FREE_LAUNCH, PLAN_NAMES, usePlan } from '@/lib/plan/plan';
import {
  MAIN_MODULE_IDS,
  VISIBLE_MODULE_GROUPS,
  lifeModules,
  mainModules,
  moduleIconMap,
} from '@/features/modules/module-config';
import type { LifeModule } from '@/types';
import { tr, trn } from '@/lib/i18n';

interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  badge?: string;
  /** Planned ("coming soon") modules are shown but not clickable. */
  disabled?: boolean;
}

const toNav = (m: LifeModule): NavItem => ({
  label: m.name,
  href: m.href,
  icon: moduleIconMap[m.icon],
  badge: m.status === 'beta' ? 'Beta' : m.status === 'planned' ? 'Soon' : undefined,
  disabled: m.status === 'planned',
});

/** Meal plan, recipes, shopping and pantry all live inside Kitchen, as tabs. */
const KITCHEN_PATHS = ['/dashboard/kitchen', '/dashboard/lunchbox', ...mainModules.map((m) => m.href)];
const mainNav: NavItem[] = [
  { label: 'Home', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Kitchen', href: '/dashboard/kitchen', icon: ChefHat },
];

/** Everything else, folded under "More" so the menu stays simple. */
const moreNav = [
  { title: 'Assistant', items: [{ label: 'Companion', href: '/dashboard/companion', icon: Sparkles, badge: 'AI' }] as NavItem[] },
  ...VISIBLE_MODULE_GROUPS.map((group) => ({
    title: group,
    items: lifeModules.filter((m) => m.group === group && !MAIN_MODULE_IDS.has(m.id)).map(toNav),
  })).filter((g) => g.items.length > 0),
];

const footerNav: NavItem[] = [
  { label: 'Settings', href: '/settings', icon: Settings },
  { label: 'Support', href: '/support', icon: LifeBuoy },
];

function NavSection({
  title,
  items,
}: {
  title: string;
  items: NavItem[];
}) {
  const pathname = usePathname();

  return (
    <div className="space-y-1">
      <p className="px-3 pb-1 text-xs font-medium uppercase tracking-wider text-muted-foreground/70">
        {trn(title)}
      </p>
      {items.map((item) => {
        const isActive =
          pathname === item.href ||
          (item.href !== '/dashboard' && pathname.startsWith(item.href)) ||
          (item.href === '/dashboard/kitchen' && KITCHEN_PATHS.some((k) => pathname.startsWith(k)));

        const Icon = item.icon;
        const inner = (
          <>
            <Icon
              className={cn(
                'h-4.5 w-4.5 shrink-0 transition-colors',
                isActive
                  ? 'text-primary'
                  : 'text-muted-foreground group-hover:text-foreground'
              )}
              size={18}
            />
            <span className="flex-1">{tr(item.label)}</span>
            {item.badge && (
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
                {trn(item.badge)}
              </span>
            )}
          </>
        );
        if (item.disabled) {
          return (
            <span
              key={item.href}
              aria-disabled="true"
              title={tr('Coming soon')}
              className="group flex cursor-not-allowed items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground/60"
            >
              {trn(inner)}
            </span>
          );
        }
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              'group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
              isActive
                ? 'bg-accent text-accent-foreground'
                : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground'
            )}
          >
            {trn(inner)}
          </Link>
        );
      })}
    </div>
  );
}

function PlanCard() {
  const { plan, loading } = usePlan();
  if (FREE_LAUNCH) return null;
  if (loading) return <div className="h-[74px]" />;
  if (plan !== 'free') {
    return (
      <Link
        href="/dashboard/upgrade"
        className="bg-girih flex items-center gap-3 rounded-xl bg-gradient-to-br from-brand-gold/20 to-brand-light/10 p-3"
      >
        <Crown className="h-5 w-5 text-[#7a5a30] dark:text-brand-gold" />
        <div>
          <p className="text-sm font-medium text-foreground">{tr('Firdam')} {trn(PLAN_NAMES[plan])}</p>
          <p className="text-xs text-muted-foreground">{tr('Jazakum Allahu khayran for your support')}</p>
        </div>
      </Link>
    );
  }
  return (
    <Link
      href="/dashboard/upgrade"
      className="bg-girih block rounded-xl bg-gradient-to-br from-primary/10 to-brand-light/10 p-3 transition-colors hover:from-primary/15"
    >
      <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
        <Crown className="h-4 w-4 text-primary" />
        {tr('Try Firdam Family free')}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        {tr('AI meal plans, receipt scanning and your whole household — CA$4.99 a month.')}
      </p>
    </Link>
  );
}

function MoreNav() {
  const pathname = usePathname();
  // Open by itself when the page you are on lives under More.
  const inside = moreNav.some((g) => g.items.some((i) => pathname.startsWith(i.href)));
  const [open, setOpen] = React.useState(inside);
  React.useEffect(() => {
    if (inside) setOpen(true);
  }, [inside]);
  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground"
      >
        <span className="flex-1 text-start">{tr('More')}</span>
        <ChevronDown className={cn('h-4 w-4 transition-transform', open && 'rotate-180')} />
      </button>
      {open && moreNav.map((g) => <NavSection key={g.title} title={tr(g.title)} items={g.items} />)}
    </div>
  );
}

export function Sidebar() {
  return (
    <aside className="flex h-full w-64 flex-col border-r border-border bg-card/40 backdrop-blur-sm">
      <div className="flex h-20 items-center border-b border-border px-5">
        <Logo href="/" height={56} />
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-5">
        <NavSection title={tr('Overview')} items={mainNav} />
        <MoreNav />
        <NavSection title={tr('Account')} items={footerNav} />
      </nav>

      <div className="border-t border-border p-4">
        <PlanCard />
      </div>
    </aside>
  );
}
