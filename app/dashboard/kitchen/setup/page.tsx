import { AppShell } from '@/components/layout/app-shell';
import { KitchenSetup } from '@/features/kitchen-setup/kitchen-setup';

export const metadata = { title: 'Kitchen setup' };

export default function KitchenSetupPage() {
  return (
    <AppShell>
      <KitchenSetup />
    </AppShell>
  );
}
