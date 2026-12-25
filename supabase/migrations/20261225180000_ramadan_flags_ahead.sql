-- Ramadan flags with the share of each dish's work that can be done the evening before
-- (steps that keep 12 hours or more, from approved recipe_stages), so the plan can count
-- only what is left to cook on the day.
drop function if exists public.ramadan_recipe_flags();
create function public.ramadan_recipe_flags()
 returns table(recipe_id uuid, suhoor boolean, iftar boolean, make_ahead boolean, freezer boolean, ahead_share numeric)
 language sql stable security definer set search_path to 'public'
as $function$
  select e.recipe_id, coalesce(e.suhoor, false), coalesce(e.iftar, false), coalesce(e.make_ahead, false), coalesce(r.freezer_ok, false),
    coalesce((select round(sum(case when (st->>'aheadHours')::numeric >= 12 then (st->>'minutes')::numeric else 0 end) / nullif(sum((st->>'minutes')::numeric), 0), 2)
              from public.recipe_stages s, jsonb_array_elements(s.stages) st
              where s.recipe_id = e.recipe_id and s.approved_at is not null), 0)
  from public.recipe_enrichment e
  join public.recipes r on r.id = e.recipe_id
  where r.is_active and (e.suhoor or e.iftar)
  order by e.recipe_id;
$function$;

revoke execute on function public.ramadan_recipe_flags() from public, anon;
grant execute on function public.ramadan_recipe_flags() to authenticated;
