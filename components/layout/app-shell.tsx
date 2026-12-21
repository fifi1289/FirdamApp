'use client';

import * as React from 'react';

import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { Sidebar } from '@/components/layout/sidebar';
import { Topbar } from '@/components/layout/topbar';
import { ReminderManager } from '@/components/reminders/reminder-manager';
import { KitchenTabs, isKitchenPath } from '@/features/kitchen/kitchen-tabs';
import { usePathname } from 'next/navigation';
import { startRecipeTranslations, useRecipeTranslationsVersion } from '@/features/recipes/recipe-i18n';

interface AppShellProps {
  children: React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const [mobileOpen, setMobileOpen] = React.useState(false);
  // French / Arabic recipe and food names: the page redraws once they arrive.
  React.useEffect(() => startRecipeTranslations(), []);
  const recipeWords = useRecipeTranslationsVersion();
  const pathname = usePathname() ?? '';

  return (
    <div className="flex min-h-screen w-full bg-background">
      {/* Desktop sidebar */}
      <div className="hidden border-r md:block print:hidden">
        <div className="sticky top-0 h-screen">
          <Sidebar />
        </div>
      </div>

      {/* Mobile sidebar */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-72 p-0 md:hidden">
          <Sidebar />
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onMenuClick={() => setMobileOpen(true)} />
        <main className="flex-1 px-4 py-6 md:px-8 md:py-8">
          {isKitchenPath(pathname) && <KitchenTabs />}
          <React.Fragment key={recipeWords}>{children}</React.Fragment>
        </main>
      </div>
      <ReminderManager />
    </div>
  );
}
