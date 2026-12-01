-- reIS at every UIS school, part 3: the admin card. Overview in
-- 20261201120000_school_every_uis.sql. Two new functions; no begin/commit; safe to re-run.

-- 4. The admin card -----------------------------------------------------------------
--
-- Installs per school: distinct install ids today, over the last 7 and the last
-- 30 Prague days. Counts INSTALLS, not people, like every figure in the console.
--
-- The same exclusions as usage_stats_unchecked: nothing before the 2026-09-07
-- epoch, nothing from the dev server (platform 'web'). For MENDELU also the same
-- "IS has named a student" gate (a faculty on some row), so its row agrees with
-- the console's own tiles. That gate cannot apply elsewhere: another school's
-- rows never carry a faculty, by design. There the client's own gate stands in
-- for it: no row is written until IS has named a student (api/feedback.ts),
-- which every row written by track_daily_usage_v2 has passed.
--
-- The console's floor of 5: a count from 1 to 4 comes back as -1. Zero is zero.
-- A school with no row in the 30 days is left out. Largest first.
create or replace function public.school_installs_unchecked() returns json
  language sql stable security definer
  set search_path = ''
as $$
  with
  today as (select (now() at time zone 'Europe/Prague')::date as d),
  named as (
    select distinct v.student_id from public.daily_active_usage v
     where v.school = 'mendelu' and v.faculty is not null
  ),
  win as (
    select u.school, u.student_id, u.usage_date
      from public.daily_active_usage u, today t
     where u.usage_date between t.d - 29 and t.d
       and u.usage_date >= date '2026-09-07'
       and u.platform is distinct from 'web'
       and (u.school <> 'mendelu' or u.student_id in (select student_id from named))
  ),
  counts as (
    select w.school,
           count(distinct w.student_id) filter (where w.usage_date = t.d) as today,
           count(distinct w.student_id) filter (where w.usage_date > t.d - 7) as d7,
           count(distinct w.student_id) as d30
      from win w, today t
     group by w.school
  )
  select json_build_object('schools', coalesce((
    select json_agg(json_build_object(
             'school', c.school,
             'today', case when c.today between 1 and 4 then -1 else c.today end,
             'd7', case when c.d7 between 1 and 4 then -1 else c.d7 end,
             'd30', case when c.d30 between 1 and 4 then -1 else c.d30 end
           ) order by c.d30 desc, c.school)
      from counts c
  ), '[]'::json));
$$;

create or replace function public.school_installs() returns json
  language plpgsql stable security definer
  set search_path = ''
as $$
begin
  if coalesce(public.get_my_role(), '') <> 'reis_admin' then
    raise exception 'forbidden';
  end if;
  return public.school_installs_unchecked();
end $$;

-- `revoke … from public` alone leaves Supabase's default EXECUTE for anon and
-- authenticated in place, so both are named.
revoke all on function public.school_installs_unchecked() from public, anon, authenticated;
grant execute on function public.school_installs_unchecked() to service_role;
revoke all on function public.school_installs() from public, anon;
grant execute on function public.school_installs() to authenticated, service_role;
