-- The kitchen setup answers (who eats, dislikes, goals, meals, busy times,
-- when people like to cook). Allergies, diets and cuisines stay in
-- meal_preferences so the planner and recipe filters keep one source.
create table if not exists public.kitchen_profiles (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  adults smallint not null default 2 check (adults between 0 and 30),
  children smallint not null default 0 check (children between 0 and 30),
  allergies_note text check (char_length(allergies_note) <= 300),
  dislikes text[] not null default '{}',
  dislikes_note text check (char_length(dislikes_note) <= 300),
  goals text[] not null default '{}',
  goals_note text check (char_length(goals_note) <= 300),
  meals text[] not null default '{breakfast,lunch,dinner}',
  ramadan_meals text[] not null default '{suhoor,iftar}',
  busy jsonb not null default '{}'::jsonb,
  cook_ahead text not null default 'sometimes' check (cook_ahead in ('yes','sometimes','no')),
  cook_slots jsonb not null default '{}'::jsonb,
  done_at timestamptz,
  skipped boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.kitchen_profiles enable row level security;

drop policy if exists "kitchen_profiles own row" on public.kitchen_profiles;
create policy "kitchen_profiles own row" on public.kitchen_profiles
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
