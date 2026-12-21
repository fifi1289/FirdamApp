import { KitchenTabs } from '@/features/kitchen/kitchen-tabs';
import { KitchenHome } from '@/features/kitchen/kitchen-home';

export const metadata = { title: 'Kitchen' };

export default function KitchenPage() {
  return (
    <>
      <KitchenTabs />
      <KitchenHome />
    </>
  );
}
