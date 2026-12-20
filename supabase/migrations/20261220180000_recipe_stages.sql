-- The parts of each recipe a family can do at different times, and how long each
-- part can wait. Written by the recipe-stages function; used by the Today plan
-- only once approved (approved_at set after a sample check).
create table if not exists public.recipe_stages (
  recipe_id uuid primary key references public.recipes(id) on delete cascade,
  stages jsonb not null,
  model text,
  raw jsonb,
  approved_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.recipe_stages enable row level security;
drop policy if exists recipe_stages_read on public.recipe_stages;
create policy recipe_stages_read on public.recipe_stages for select using (approved_at is not null);
drop policy if exists recipe_stages_admin on public.recipe_stages;
create policy recipe_stages_admin on public.recipe_stages for all using (public.is_admin());

create or replace function public.recipes_to_stage(p_limit integer, p_part integer, p_parts integer)
returns setof uuid
language sql stable security definer
set search_path to 'public'
as $$
  select r.id from recipes r
  where r.is_active
    and not exists (select 1 from recipe_stages s where s.recipe_id = r.id)
    and (abs(hashtext(r.id::text)) % greatest(p_parts, 1)) = p_part
  order by r.id limit least(p_limit, 50);
$$;
revoke all on function public.recipes_to_stage(integer, integer, integer) from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on function public.recipes_to_stage(integer, integer, integer) from anon, authenticated;
  end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.recipes_to_stage(integer, integer, integer) to service_role;
  end if;
end $$;
