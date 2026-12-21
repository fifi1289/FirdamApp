import { KitchenTabs } from '@/features/kitchen/kitchen-tabs';
import { PantryDashboard } from '@/features/pantry/pantry-dashboard';

export const metadata = { title: 'Pantry' };

export default function PantryPage() {
  return (
    <>
      <KitchenTabs />
      <PantryDashboard />
    </>
  );
}
