-- Dishes Firdaous approved for the library (the recipe sheet): recipe-fill's "wish"
-- action writes each one, checks it, photographs it and translates it.
create table if not exists public.recipe_wishlist (
  id bigserial primary key,
  dish text not null,
  cuisine text not null,
  meal text not null,
  tags text[] not null default '{}',
  status text not null default 'pending' check (status in ('pending', 'done', 'rejected')),
  recipe_id uuid references public.recipes(id) on delete set null,
  tries smallint not null default 0,
  last_error text,
  created_at timestamptz not null default now(),
  unique (dish)
);
alter table public.recipe_wishlist enable row level security;
drop policy if exists recipe_wishlist_admin on public.recipe_wishlist;
create policy recipe_wishlist_admin on public.recipe_wishlist for all using (public.is_admin());

-- Drinks and homemade basics (spreads, cheeses, sauces) are recipes too, but never planned as meals.
insert into public.meal_types (name)
  select v.name from (values ('Drink'), ('Homemade basics')) v(name)
  where not exists (select 1 from public.meal_types m where lower(m.name) = lower(v.name));
