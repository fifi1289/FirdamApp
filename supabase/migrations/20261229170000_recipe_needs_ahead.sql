-- Recipes that can't be made the same moment: an overnight soak, or four hours or more of marinating or chilling.
alter table public.recipes add column if not exists needs_ahead boolean not null default false;
with s as (select recipe_id, string_agg(instruction,' ' order by step_number) t from public.recipe_steps group by recipe_id)
update public.recipes r set needs_ahead = true from s where s.recipe_id = r.id and r.is_active and
 regexp_replace(s.t, '(\m([1-9]0?|1[0-9]0) ?(minutes?|mins?)|\m(one|an|1|2|3|1 to 2|2 to 3) ?(hours?|hrs?))\M[^.]{0,20}(\mor\M|preferably|ideally|even better)[^.]{0,12}overnight|overnight if [a-z ]+', '', 'gi')
 ~* 'overnight|night before|(for|at least) ([4-9]|1[0-9]|24) ?(hours|hrs)';
