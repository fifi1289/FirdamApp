import { KitchenTabs } from '@/features/kitchen/kitchen-tabs';
import { RecipesDashboard } from '@/features/recipes/recipes-dashboard';

export const metadata = { title: 'Recipes' };

export default function RecipesPage() {
  return (
    <>
      <KitchenTabs />
      <RecipesDashboard />
    </>
  );
}
