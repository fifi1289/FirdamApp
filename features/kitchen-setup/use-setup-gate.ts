'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

import { createSupabaseBrowserClient } from '@/lib/supabase/client';

/**
 * Setup comes first: a signed-in person who hasn't answered the kitchen
 * questions (or chosen "Later") is sent to them before seeing recipes or plans.
 */
export function useSetupGate() {
  const router = useRouter();
  useEffect(() => {
    const db = createSupabaseBrowserClient() as unknown as { from: (t: string) => any; auth: any };
    db.auth.getUser().then(({ data }: { data: { user: unknown } }) => {
      if (!data.user) return;
      db.from('kitchen_profiles')
        .select('user_id')
        .maybeSingle()
        .then(({ data: row, error }: { data: unknown; error: unknown }) => {
          if (!error && !row) router.replace('/dashboard/kitchen/setup');
        });
    });
  }, [router]);
}
