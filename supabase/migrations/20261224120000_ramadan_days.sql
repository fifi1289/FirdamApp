-- Ramadan setup, second version: the family's real days (when they're home,
-- what fills their evenings, freezer space, lighter last ten nights).
alter table public.ramadan_settings add column if not exists home_from text not null default 'allday'
  check (home_from in ('allday', 'noon', 'three', 'five', 'maghrib', 'shifts'));
alter table public.ramadan_settings add column if not exists evenings text[] not null default '{}';
alter table public.ramadan_settings add column if not exists freezer text not null default 'small'
  check (freezer in ('none', 'small', 'full'));
alter table public.ramadan_settings add column if not exists last_ten boolean not null default false;

-- The flags now also say which recipes freeze well (recipes.freezer_ok is true only
-- when checked: unknown counts as no, so a dish is never wrongly called freezer-safe).
drop function if exists public.ramadan_recipe_flags();
create function public.ramadan_recipe_flags()
returns table (recipe_id uuid, suhoor boolean, iftar boolean, make_ahead boolean, freezer boolean)
language sql
stable
security definer
set search_path = public
as $$
  select e.recipe_id, coalesce(e.suhoor, false), coalesce(e.iftar, false), coalesce(e.make_ahead, false), coalesce(r.freezer_ok, false)
  from public.recipe_enrichment e
  join public.recipes r on r.id = e.recipe_id
  where r.is_active and (e.suhoor or e.iftar);
$$;

revoke all on function public.ramadan_recipe_flags() from public, anon;
grant execute on function public.ramadan_recipe_flags() to authenticated;
