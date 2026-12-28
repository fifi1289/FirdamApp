-- People at home who eat during the day in Ramadan (breakfast and lunch): counts
-- only, and whether it is all Ramadan or some days. No names, no reason.
alter table public.ramadan_settings add column if not exists day_eaters jsonb not null default '{}';
