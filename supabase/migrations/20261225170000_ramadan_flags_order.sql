-- Ramadan flags in a fixed order, so the apps can read them page by page
-- (the API sends at most 1,000 rows per request and there are more dishes than that).
create or replace function public.ramadan_recipe_flags()
 returns table(recipe_id uuid, suhoor boolean, iftar boolean, make_ahead boolean, freezer boolean)
 language sql stable security definer set search_path to 'public'
as $function$
  select e.recipe_id, coalesce(e.suhoor, false), coalesce(e.iftar, false), coalesce(e.make_ahead, false), coalesce(r.freezer_ok, false)
  from public.recipe_enrichment e
  join public.recipes r on r.id = e.recipe_id
  where r.is_active and (e.suhoor or e.iftar)
  order by e.recipe_id;
$function$;
