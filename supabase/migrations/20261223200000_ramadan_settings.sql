-- Your Ramadan: the family's answers (cuisines, who is fasting, when they cook,
-- health needs, iftar courses) and their swapped dishes, shared by web and app.
create table if not exists public.ramadan_settings (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  cuisines text[] not null default '{}',
  adults int not null default 2 check (adults between 0 and 30),
  children int not null default 0 check (children between 0 and 30),
  cook_times text[] not null default '{afternoon}',
  health text[] not null default '{}',
  courses text[] not null default '{drink,soup,starter,main,dessert}',
  balanced_suhoor boolean not null default true,
  reminders boolean not null default true,
  kitchen_minutes int not null default 60 check (kitchen_minutes between 15 and 240),
  swaps jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.ramadan_settings enable row level security;
drop policy if exists "Own Ramadan settings" on public.ramadan_settings;
create policy "Own Ramadan settings" on public.ramadan_settings for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
-- Same two-step-verification rule as every other table.
drop policy if exists require_2fa_when_enabled on public.ramadan_settings;
create policy require_2fa_when_enabled on public.ramadan_settings as restrictive for all to authenticated
  using (public.mfa_satisfied()) with check (public.mfa_satisfied());
revoke all on public.ramadan_settings from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then revoke all on public.ramadan_settings from anon; end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then grant select, insert, update, delete on public.ramadan_settings to authenticated; end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then grant all on public.ramadan_settings to service_role; end if;
end $$;
-- Added after the first version: hands-on minutes before iftar.
alter table public.ramadan_settings add column if not exists kitchen_minutes int not null default 60 check (kitchen_minutes between 15 and 240);
-- Cooking for at iftar (fasting or not), apart from those fasting (suhoor).
alter table public.ramadan_settings add column if not exists iftar_adults int check (iftar_adults between 0 and 60);
alter table public.ramadan_settings add column if not exists iftar_children int check (iftar_children between 0 and 60);
