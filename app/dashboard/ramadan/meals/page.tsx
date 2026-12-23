import { Suspense } from 'react';

import { RamadanMeals } from '@/features/ramadan/ramadan-meals';

export const metadata = { title: 'Your Ramadan plan' };

export default function RamadanMealsPage() {
  // Reads ?tab= and ?setup= from the address.
  return (
    <Suspense>
      <RamadanMeals />
    </Suspense>
  );
}
