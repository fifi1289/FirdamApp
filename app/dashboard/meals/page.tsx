import { KitchenTabs } from '@/features/kitchen/kitchen-tabs';
import { MealsDashboard } from '@/features/meals/meals-dashboard';

export const metadata = { title: 'Kitchen · Meal plan' };

export default function MealsPage() {
  return (
    <>
      <KitchenTabs />
      <MealsDashboard />
    </>
  );
}
