'use client';

import { useEffect, useMemo, useState } from 'react';

import { Card, CardContent } from '@/components/ui/card';
import { countryName } from '@/features/groceries/partners';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import type { Database } from '@/types/database';

type Row = Database['public']['Tables']['women_network']['Row'];

const ROLE: Record<Row['role'], string> = { work: 'Looking for work', hire: 'Hiring', both: 'Both' };

/** Admin → Women helping women: who joined the list, to connect sisters by hand. */
export function WomenAdmin() {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [filter, setFilter] = useState<'all' | Row['role']>('all');

  useEffect(() => {
    supabase
      .from('women_network')
      .select('*')
      .order('created_at', { ascending: false })
      .then(({ data }) => setRows((data as Row[]) ?? []));
  }, [supabase]);

  if (!rows) return <p className="text-sm text-muted-foreground">Loading…</p>;
  const count = (r: Row['role']) => rows.filter((x) => x.role === r).length;
  const shown = filter === 'all' ? rows : rows.filter((x) => x.role === filter);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 text-sm">
        {(['all', 'work', 'hire', 'both'] as const).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`rounded-full border px-3 py-1.5 ${filter === f ? 'border-primary bg-primary text-primary-foreground' : 'border-border'}`}
          >
            {f === 'all' ? `All (${rows.length})` : `${ROLE[f]} (${count(f)})`}
          </button>
        ))}
      </div>
      {shown.length === 0 && <p className="text-sm text-muted-foreground">Nobody yet.</p>}
      {shown.map((r) => (
        <Card key={r.id}>
          <CardContent className="space-y-1 p-4 text-sm">
            <p className="font-semibold">
              {ROLE[r.role]} · {countryName(r.country)} {r.online_ok ? '· online OK' : ''}
            </p>
            <p>{[...r.skills, r.other_skill].filter(Boolean).join(', ')}</p>
            {r.note && <p className="whitespace-pre-line text-muted-foreground">{r.note}</p>}
            <p className="text-xs text-muted-foreground">
              {r.contact_ok ? r.account_email : 'No email consent'} · joined {new Date(r.created_at).toLocaleDateString()}
            </p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
