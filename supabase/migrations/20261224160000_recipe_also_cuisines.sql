-- A dish that is truly eaten in several countries (harees, thareed, machboos across
-- the Gulf) belongs to each of them: its own cuisine stays in recipes.cuisine_id, the
-- others are listed here. Plans and filters treat every listed cuisine as the dish's own.
create table if not exists public.recipe_also_cuisines (
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  cuisine_id uuid not null references public.cuisines(id) on delete cascade,
  primary key (recipe_id, cuisine_id)
);
alter table public.recipe_also_cuisines enable row level security;
drop policy if exists read_recipe_also_cuisines on public.recipe_also_cuisines;
create policy read_recipe_also_cuisines on public.recipe_also_cuisines for select to authenticated using (true);
drop policy if exists require_2fa_when_enabled on public.recipe_also_cuisines;
create policy require_2fa_when_enabled on public.recipe_also_cuisines as restrictive for all to authenticated
  using (public.mfa_satisfied()) with check (public.mfa_satisfied());
revoke all on public.recipe_also_cuisines from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then revoke all on public.recipe_also_cuisines from anon; end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then grant select on public.recipe_also_cuisines to authenticated; end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then grant all on public.recipe_also_cuisines to service_role; end if;
end $$;
