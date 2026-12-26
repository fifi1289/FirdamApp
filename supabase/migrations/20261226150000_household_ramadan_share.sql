-- One Ramadan plan for the whole household: the first person who set up Ramadan
-- (yourself first, then the household owner, then the earliest) makes the plan;
-- allergies are everyone's in the household, so the shared plan is safe for all.
create or replace function public.household_ramadan_share()
returns jsonb language sql stable security definer set search_path = public as $$
  with hh as (select public.my_household_id() as hid),
  people as (
    select auth.uid() as user_id
    union
    select hm.user_id from public.household_members hm join hh on hm.household_id = hh.hid
  ),
  plan_owner as (
    select r.user_id from public.ramadan_settings r join people p using (user_id)
    order by (r.user_id = auth.uid()) desc,
             (r.user_id = (select h.owner_id from public.households h where h.id = (select hid from hh))) desc,
             r.created_at
    limit 1
  )
  select case when auth.uid() is null then null else jsonb_build_object(
    'planUser', coalesce((select user_id from plan_owner), auth.uid()),
    'settings', (select to_jsonb(r) - 'user_id' from public.ramadan_settings r where r.user_id = (select user_id from plan_owner)),
    'shared', coalesce((select user_id from plan_owner) <> auth.uid(), false),
    'sharedBy', (select hm.display_name from public.household_members hm where hm.user_id = (select user_id from plan_owner) and hm.user_id <> auth.uid() limit 1),
    'allergies', coalesce((select jsonb_agg(distinct a) from public.meal_preferences m join people p using (user_id), unnest(m.allergies) a), '[]'::jsonb),
    'answered', exists (select 1 from public.meal_preferences m join people p using (user_id))
  ) end;
$$;
revoke all on function public.household_ramadan_share() from public, anon;
grant execute on function public.household_ramadan_share() to authenticated;
