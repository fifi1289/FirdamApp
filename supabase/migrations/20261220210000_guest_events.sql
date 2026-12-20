-- Guests: a planned visit (when, who, allergies, courses) and the chosen menu.
create table if not exists public.guest_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  event_date date not null,
  arrive_at time not null,
  occasions text[] not null default '{}',
  adults int not null default 1 check (adults between 0 and 200),
  children int not null default 0 check (children between 0 and 200),
  allergies text[] not null default '{}',
  needs text[] not null default '{}',
  courses text[] not null default '{}',
  cuisines text[] not null default '{}',
  menu jsonb not null default '[]',
  -- The plan counted back from the arrival (GuestStep[]), so Today can show each job at its time.
  steps jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists guest_events_user_date on public.guest_events (user_id, event_date);
alter table public.guest_events enable row level security;
drop policy if exists "Own guest events" on public.guest_events;
create policy "Own guest events" on public.guest_events for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.guest_events from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then revoke all on public.guest_events from anon; end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then grant select, insert, update, delete on public.guest_events to authenticated; end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then grant all on public.guest_events to service_role; end if;
end $$;
