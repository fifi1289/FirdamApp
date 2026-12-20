import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { TodayPlan } from '@/features/kitchen-setup/today-plan';

export const metadata = { title: 'Today in the kitchen' };

export default function TodayPage() {
  return (
    <AppShell>
      <PageHeader title="Today in the kitchen" description="Every kitchen job at its time, around work, rest and prayers." />
      <TodayPlan />
    </AppShell>
  );
}
