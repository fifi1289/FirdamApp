-- Storage, make-ahead, suhoor and iftar suggestions for each recipe, written by
-- the recipe-enrich function into a review table before anything is applied.
create table if not exists public.recipe_enrichment (
  recipe_id uuid primary key references public.recipes(id) on delete cascade,
  storage_instructions text,
  fridge_days integer check (fridge_days is null or (fridge_days between 0 and 7)),
  freezer_ok boolean,
  freezer_months integer check (freezer_months is null or (freezer_months between 0 and 6)),
  make_ahead boolean,
  make_ahead_note text,
  suhoor boolean,
  iftar boolean,
  cuisine_guess text,
  model text,
  raw jsonb,
  created_at timestamptz not null default now(),
  applied_at timestamptz
);
alter table public.recipe_enrichment enable row level security;
drop policy if exists recipe_enrichment_admin on public.recipe_enrichment;
create policy recipe_enrichment_admin on public.recipe_enrichment for all using (public.is_admin());

alter table public.recipes
  add column if not exists fridge_days integer,
  add column if not exists freezer_ok boolean,
  add column if not exists freezer_months integer,
  add column if not exists make_ahead boolean,
  add column if not exists make_ahead_note text;

create or replace function public.recipes_to_enrich(p_limit integer, p_part integer, p_parts integer)
returns setof uuid
language sql stable security definer
set search_path to 'public'
as $$
  select r.id from recipes r
  where r.is_active
    and not exists (select 1 from recipe_enrichment e where e.recipe_id = r.id)
    and (abs(hashtext(r.id::text)) % greatest(p_parts, 1)) = p_part
  order by r.id limit least(p_limit, 50);
$$;
revoke all on function public.recipes_to_enrich(integer, integer, integer) from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on function public.recipes_to_enrich(integer, integer, integer) from anon, authenticated;
  end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.recipes_to_enrich(integer, integer, integer) to service_role;
  end if;
end $$;
