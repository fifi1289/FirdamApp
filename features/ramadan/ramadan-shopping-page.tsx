'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ExternalLink } from 'lucide-react';

import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { useCurrency } from '@/features/budget/budget-config';
import { AFFILIATE_NOTE } from '@/features/groceries/shop-links';
import { partnersIn } from '@/features/groceries/partners';
import { PartnerShops, usePartnerShops, useVisiblePartners } from '@/features/groceries/partner-shops';
import {
  RAMADAN_CATEGORIES,
  RAMADAN_ICON_PATHS,
  ramadanItems,
  type RamadanCategory,
  type RamadanIcon,
} from '@/features/ramadan/ramadan-shopping';
import { tr, trn } from '@/lib/i18n';

/** The item's own photo; its category's icon while it loads or if it can't. */
function ItemPhoto({ src, category }: { src: string; category: RamadanCategory }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="relative mb-1 flex aspect-square w-full items-center justify-center" style={{ background: category.tint.bg }}>
      <RamadanGlyph icon={category.icon} size={26} color={category.tint.fg} />
      {!failed && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
      )}
      {/* Shows the photo opens the shop. */}
      <span className="absolute bottom-2 end-2 inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-foreground shadow-sm">
        <ExternalLink className="h-4 w-4" />
      </span>
    </span>
  );
}

function RamadanGlyph({ icon, size = 24, color }: { icon: RamadanIcon; size?: number; color: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {RAMADAN_ICON_PATHS[icon].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

/** Ramadan shopping: categories as tiles, then the items of one category with a Buy online link each. */
export function RamadanShopping() {
  const { currency } = useCurrency();
  const shops = usePartnerShops();
  const visible = useVisiblePartners(shops);
  const [open, setOpen] = useState<RamadanCategory | null>(null);

  if (open) {
    const items = ramadanItems(open, currency, { clothing: partnersIn(visible, 'clothing').length > 0 });
    return (
      <AppShell>
        <button type="button" onClick={() => setOpen(null)} className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> {tr('Ramadan shopping')}
        </button>
        <div className="mb-5 flex items-center gap-3">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl" style={{ background: open.tint.bg }}>
            <RamadanGlyph icon={open.icon} color={open.tint.fg} />
          </span>
          <h1 className="text-2xl font-bold text-foreground">{tr(open.title)}</h1>
        </div>

        {open.partners && (
          <div className="mb-6">
            <PartnerShops shops={shops} department={open.partners} compact />
          </div>
        )}

        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {items.map((i) => (
            <li key={i.name}>
              <a
                href={i.url}
                target="_blank"
                rel="sponsored noopener noreferrer"
                aria-label={tr('Buy {0} online', [tr(i.name)])}
                className="group flex h-full flex-col items-center gap-1.5 overflow-hidden rounded-2xl border bg-card pb-3 text-center transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <ItemPhoto src={i.image} category={open} />
                <span className="px-3 text-sm font-semibold text-foreground">{tr(i.name)}</span>
                {i.note && <span className="px-3 text-xs text-muted-foreground">{tr(i.note)}</span>}
              </a>
            </li>
          ))}
        </ul>
        {items.some((i) => i.affiliate) && <p className="mt-4 text-xs text-muted-foreground">{trn(AFFILIATE_NOTE)}</p>}
      </AppShell>
    );
  }

  return (
    <AppShell>
      <Link href="/dashboard/ramadan" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> {tr('Ramadan')}
      </Link>
      <PageHeader title={tr('Ramadan shopping')} description={tr('Everything for the month, ready before day 1.')} />
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {RAMADAN_CATEGORIES.map((c) => (
          <li key={c.id}>
            <button
              type="button"
              onClick={() => {
                setOpen(c);
                window.scrollTo({ top: 0 });
              }}
              className="flex h-full w-full flex-col items-start gap-2 rounded-2xl p-4 text-left transition-opacity hover:opacity-90"
              style={{ background: c.tint.bg, color: c.tint.fg }}
            >
              <RamadanGlyph icon={c.icon} size={28} color={c.tint.fg} />
              <span className="text-sm font-bold">{tr(c.title)}</span>
              <span className="text-xs" style={{ color: c.tint.soft }}>
                {tr(c.examples)}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </AppShell>
  );
}
