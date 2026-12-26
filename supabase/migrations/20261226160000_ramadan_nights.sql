-- The 30-night Ramadan kitchen challenge: one row per night the family cooked
-- their planned iftar. Only the person themselves can read or write their nights.
create table if not exists public.ramadan_nights (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  night date not null,
  created_at timestamptz not null default now(),
  primary key (user_id, night)
);
alter table public.ramadan_nights enable row level security;
create policy "Own Ramadan nights" on public.ramadan_nights for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy require_2fa_when_enabled on public.ramadan_nights as restrictive for all to authenticated
  using (mfa_satisfied()) with check (mfa_satisfied());
