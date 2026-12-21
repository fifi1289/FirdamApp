import { KitchenTabs } from '@/features/kitchen/kitchen-tabs';
import { GroceriesDashboard } from '@/features/groceries/groceries-dashboard';

export const metadata = { title: 'Shopping' };

export default function ShoppingPage() {
  return (
    <>
      <KitchenTabs />
      <GroceriesDashboard />
    </>
  );
}
