-- Which recipes suit suhoor and iftar (and can be made ahead), for the Ramadan meal plan.
-- recipe_enrichment stays admin-only (it holds the model's raw output); this returns only the flags.
create or replace function public.ramadan_recipe_flags()
returns table (recipe_id uuid, suhoor boolean, iftar boolean, make_ahead boolean)
language sql
stable
security definer
set search_path = public
as $$
  select e.recipe_id, coalesce(e.suhoor, false), coalesce(e.iftar, false), coalesce(e.make_ahead, false)
  from public.recipe_enrichment e
  join public.recipes r on r.id = e.recipe_id
  where r.is_active and (e.suhoor or e.iftar);
$$;

revoke all on function public.ramadan_recipe_flags() from public, anon;
grant execute on function public.ramadan_recipe_flags() to authenticated;
