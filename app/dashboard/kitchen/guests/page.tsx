import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { GuestsPlanner } from '@/features/kitchen-setup/guests-planner';

export const metadata = { title: 'Guests' };

export default function GuestsPage() {
  return (
    <AppShell>
      <PageHeader title="Guests" description="A menu everyone can eat, and a plan counted back from when they arrive." />
      <GuestsPlanner />
    </AppShell>
  );
}
