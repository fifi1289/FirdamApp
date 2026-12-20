-- Library recipes whose storage note has no French or Arabic yet (for storage-translate).
create or replace function public.storage_to_translate(p_limit integer, p_part integer, p_parts integer)
returns table (id uuid, storage_instructions text)
language sql stable security definer
set search_path to 'public'
as $$
  select r.id, r.storage_instructions from recipes r
  where r.is_active and coalesce(r.storage_instructions, '') <> ''
    and exists (select 1 from recipe_translations t where t.recipe_id = r.id and t.storage_instructions is null)
    and (abs(hashtext(r.id::text)) % greatest(p_parts, 1)) = p_part
  order by r.id limit least(p_limit, 50);
$$;
revoke all on function public.storage_to_translate(integer, integer, integer) from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on function public.storage_to_translate(integer, integer, integer) from anon, authenticated;
  end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.storage_to_translate(integer, integer, integer) to service_role;
  end if;
end $$;
