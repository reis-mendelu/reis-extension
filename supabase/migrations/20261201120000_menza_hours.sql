-- Canteen opening hours a reIS admin set in place of SKM's (December 2026).
--
-- reIS reads each canteen's and the pizzeria's opening hours from SKM's own
-- jídelní lístek and shows them as written. SKM's page is not always right: on
-- 1 December 2026 a student photographed the pizzeria's door, which gave
-- výdej 10:00 - 14:20 and Friday until 13:30, against the page's 10:30 - 14:30
-- and 13:00. This table lets a reIS admin type the hours that are true; a row
-- replaces that outlet's scraped hours for everyone, and deleting the row
-- gives SKM's back.
--
-- `outlet` is the Jídelníček's own tab label: X, JAK, KA, Pizza. `lines_cz` and
-- `lines_en` are the lines shown, one per row ("Po-Čt 8:00 - 15:00"); the
-- English lines may be empty, and the app then shows the Czech ones.
--
-- Every app downloads the whole table anonymously, so the request says nothing
-- about the student. Only a signed-in reis_admin writes.
--
-- Additive and safe for every released build: one new table no released build
-- references. Safe to re-run. supabase/tests/menza_hours.test.sql checks the
-- behaviour.

create table if not exists public.menza_hours (
  outlet text primary key check (outlet ~ '^[A-Za-z]{1,12}$'),
  lines_cz text[] not null
    check (cardinality(lines_cz) between 1 and 6 and array_position(lines_cz, '') is null),
  lines_en text[] not null default '{}'
    check (cardinality(lines_en) <= 6 and array_position(lines_en, '') is null),
  set_at timestamptz not null default now()
);

comment on table public.menza_hours is
  'Opening hours a reIS admin set for a canteen or the pizzeria in place of the ones SKM''s page gives. Read by the builds after 5.8.1.';

alter table public.menza_hours enable row level security;

drop policy if exists menza_hours_read on public.menza_hours;
create policy menza_hours_read on public.menza_hours
  for select to anon, authenticated
  using (true);

drop policy if exists menza_hours_admin_insert on public.menza_hours;
create policy menza_hours_admin_insert on public.menza_hours
  for insert to authenticated
  with check (public.get_my_role() = 'reis_admin');

-- The console's upsert is INSERT … ON CONFLICT DO UPDATE, which needs both.
drop policy if exists menza_hours_admin_update on public.menza_hours;
create policy menza_hours_admin_update on public.menza_hours
  for update to authenticated
  using (public.get_my_role() = 'reis_admin')
  with check (public.get_my_role() = 'reis_admin');

drop policy if exists menza_hours_admin_delete on public.menza_hours;
create policy menza_hours_admin_delete on public.menza_hours
  for delete to authenticated
  using (public.get_my_role() = 'reis_admin');

-- The schema's default privileges grant every new table to anon: take the
-- writes back from it, and leave authenticated only what the policies gate.
revoke insert, update, delete, truncate on public.menza_hours from anon;
revoke truncate on public.menza_hours from authenticated;
grant select on public.menza_hours to anon, authenticated;
grant insert, update, delete on public.menza_hours to authenticated;
