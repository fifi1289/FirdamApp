-- Optional busy times for each day of the week (work, school run, a class…), so the
-- Ramadan plan keeps the kitchen out of them. Null: worked out from home_from and evenings.
alter table public.ramadan_settings add column if not exists week jsonb;
comment on column public.ramadan_settings.week is 'Optional busy times for each day of the week, Sunday first: [[{kind, from, to}], ...]. Null: worked out from home_from and evenings.';
