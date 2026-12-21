import { redirect } from 'next/navigation';

/** Kitchen opens on its first tab, the meal plan (which holds Today, guests and the rest). */
export default function KitchenPage() {
  redirect('/dashboard/meals');
}
