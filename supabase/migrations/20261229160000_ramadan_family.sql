-- "Sister or brother" (optional, private) and one Quran goal for the whole family.
create table if not exists public.ramadan_me (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  gender text check (gender in ('sister', 'brother')),
  updated_at timestamptz not null default now()
);
alter table public.ramadan_me enable row level security;
drop policy if exists ramadan_me_own on public.ramadan_me;
create policy ramadan_me_own on public.ramadan_me for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- scope: the household, or the person when they have none. Reached only through the functions below.
create table if not exists public.ramadan_quran_goals (
  scope uuid not null,
  hijri_year int not null check (hijri_year between 1400 and 1600),
  khatmas int not null check (khatmas between 1 and 30),
  updated_at timestamptz not null default now(),
  primary key (scope, hijri_year)
);
alter table public.ramadan_quran_goals enable row level security;
revoke all on public.ramadan_quran_goals from anon, authenticated;

-- The family sees one total, never who read how much.
create or replace function public.household_quran_goal(p_year int)
returns jsonb language sql stable security definer set search_path = public as $$
  with people as (
    select auth.uid() as user_id
    union
    select hm.user_id from public.household_members hm where hm.household_id = public.my_household_id()
  )
  select case when auth.uid() is null then null else jsonb_build_object(
    'khatmas', coalesce((select g.khatmas from public.ramadan_quran_goals g where g.scope = coalesce(public.my_household_id(), auth.uid()) and g.hijri_year = p_year), 0),
    'pages', coalesce((select sum(d.quran_pages) from public.ramadan_days d join people p using (user_id) where d.hijri_year = p_year), 0),
    'people', (select count(*) from people)
  ) end;
$$;

-- 0 removes the goal.
create or replace function public.set_household_quran_goal(p_year int, p_khatmas int)
returns void language plpgsql security definer set search_path = public as $$
declare v_scope uuid := coalesce(public.my_household_id(), auth.uid());
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if p_khatmas <= 0 then
    delete from public.ramadan_quran_goals where scope = v_scope and hijri_year = p_year;
  else
    insert into public.ramadan_quran_goals (scope, hijri_year, khatmas) values (v_scope, p_year, least(p_khatmas, 30))
    on conflict (scope, hijri_year) do update set khatmas = excluded.khatmas, updated_at = now();
  end if;
end $$;

revoke all on function public.household_quran_goal(int) from public, anon;
revoke all on function public.set_household_quran_goal(int, int) from public, anon;
grant execute on function public.household_quran_goal(int) to authenticated;
grant execute on function public.set_household_quran_goal(int, int) to authenticated;
