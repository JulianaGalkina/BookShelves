-- A private, independent goal for each user and calendar year.
begin;

create table public.reading_goals (
  user_id uuid not null references auth.users (id) on delete cascade,
  year integer not null check (year between 1 and 9999),
  target_books integer not null check (target_books between 1 and 9999),
  primary key (user_id, year)
);

alter table public.reading_goals enable row level security;
revoke all on table public.reading_goals from public, anon, authenticated;
grant select, insert, update on table public.reading_goals to authenticated;

create policy reading_goals_select_own on public.reading_goals
for select to authenticated using (user_id = (select auth.uid()));

create policy reading_goals_insert_own on public.reading_goals
for insert to authenticated with check (user_id = (select auth.uid()));

create policy reading_goals_update_own on public.reading_goals
for update to authenticated using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

commit;
