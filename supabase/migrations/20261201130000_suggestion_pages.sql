-- Send-page, part 1: where a sent IS page is kept, and for how long
-- (docs/superpowers/specs/2026-12-01-reis-on-every-uis-school-design.md §5).
-- Additive only: a new table, a new prune function, a new cron job. Released
-- builds never touch any of it. No begin/commit; safe to re-run.
--
-- A page is the IS page behind a screen reIS could not read, cleaned on the
-- student's device, shown to them, and sent only when they press Odeslat. It
-- is kept apart from suggestion_attachments on purpose: those live 2 years
-- (and that table's CHECK requires a screenshot or diagnostics), a page lives
-- 30 days at most. The report around it keeps the 2 years.

create table if not exists public.suggestion_pages (
  suggestion_id bigint not null references public.suggestions(id) on delete cascade,
  -- reIS's own id for the page ('schedule', 'exams', …), never IS text.
  page_name     text   not null,
  -- The cleaned HTML, gzipped on the device.
  page_gz       bytea  not null,
  created_at    timestamptz not null default now(),
  primary key (suggestion_id, page_name),
  constraint suggestion_pages_name check (page_name ~ '^[a-zA-Z]{1,40}$'),
  constraint suggestion_pages_gzip check (
    octet_length(page_gz) <= 2097152
    and substring(page_gz from 1 for 2) = '\x1f8b'::bytea
  )
);

create index if not exists suggestion_pages_created_at on public.suggestion_pages (created_at);

alter table public.suggestion_pages enable row level security;

-- Read by the admin console only, like the other attachments. Nothing is
-- grantable to anon: the write path is submit_suggestion_v5 (SECURITY DEFINER).
drop policy if exists "Admin read suggestion pages" on public.suggestion_pages;
create policy "Admin read suggestion pages" on public.suggestion_pages
  for select to authenticated using (public.get_my_role() = 'reis_admin');

-- A fresh Supabase grants anon and authenticated ALL on a new table (see the
-- baseline's "Grants prod does NOT have"); take that back explicitly.
revoke all on table public.suggestion_pages from anon, authenticated;
grant select on table public.suggestion_pages to authenticated;
grant all on table public.suggestion_pages to service_role;

-- Its own prune, its own job: 30 days at most, whatever happens to the report.
-- Hourly and an hour early, so no page outlives 30 days by a day's schedule.
create or replace function public.prune_suggestion_pages() returns void
language sql
security definer
set search_path = public
as $$
  delete from public.suggestion_pages
   where created_at < now() - interval '30 days' + interval '1 hour';
$$;

revoke all on function public.prune_suggestion_pages() from public;
revoke execute on function public.prune_suggestion_pages() from anon, authenticated;
grant execute on function public.prune_suggestion_pages() to service_role;

-- cron.schedule with an existing name replaces that job, so a re-run is safe.
select cron.schedule(
  'prune-suggestion-pages',
  '27 * * * *',
  $$select public.prune_suggestion_pages()$$
);
