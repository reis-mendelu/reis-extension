-- reIS at every UIS school, the counting part (spec
-- docs/superpowers/specs/2026-12-01-reis-on-every-uis-school-design.md, Q9, Q26,
-- section 6 and PR plan item 6).
--
-- The one extension listing now runs at twelve UIS schools. The daily install
-- count and reports come from every one of them, labelled with the school, so
-- reIS can show a partner how many students use it per school. Faculty and
-- programme are still stored for MENDELU only (track_daily_usage_v2 nulls them
-- for any other school, unchanged), and the client no longer sends them from
-- another school at all. Content (Novinky, societies, map events, venues) stays
-- MENDELU's: nothing here touches a content table.
--
-- 1. The `school` CHECK on daily_active_usage, feature_usage and suggestions
--    (20261117130000_school_columns.sql) widened from three ids to the twelve
--    of src/utils/schoolProfiles.ts. Drop and re-add: every existing row passes,
--    and a wider list rejects nothing a released build sends.
-- 2. The three writers that check the school (20261117130100_school_writers.sql
--    and, for track_feature_usage_v2, the newest whitelist in
--    20261130130000_feature_internship_ey_brno.sql), CREATE OR REPLACE with
--    their newest body verbatim and the twelve ids. Same signatures, so owners
--    and grants are kept; the grants are restated as the originals did.
-- 3. Five feature labels for the popup and send-page (the spec's "Counting"
--    section): screen_popup, popup_open_is, school_enabled, page_sent,
--    school_pages_sent. Whitelisted now so the PRs that add their calls never
--    hit a database that drops them; no released build sends them.
-- 4. school_installs: the admin card "Instalace podle školy", installs per
--    school today, over 7 and over 30 days. An unchecked function for
--    service_role and a checked one for a signed-in reis_admin, as
--    usage_stats and school_stats are. Every existing stats function keeps
--    counting school = 'mendelu' only.
--
-- Additive for every released build: wider checks and whitelists, two new
-- functions. No begin/commit. Safe to re-run.

-- 1. Columns ---------------------------------------------------------------------

alter table public.daily_active_usage
  drop constraint if exists daily_active_usage_school_check,
  add constraint daily_active_usage_school_check check (school in ('mendelu', 'vse', 'czu', 'peuni', 'vskk', 'savs', 'vso', 'stuba', 'uniag', 'tuzvo', 'paneurouni', 'vssvalzbety'));

alter table public.feature_usage
  drop constraint if exists feature_usage_school_check,
  add constraint feature_usage_school_check check (school in ('mendelu', 'vse', 'czu', 'peuni', 'vskk', 'savs', 'vso', 'stuba', 'uniag', 'tuzvo', 'paneurouni', 'vssvalzbety'));

alter table public.suggestions
  drop constraint if exists suggestions_school_check,
  add constraint suggestions_school_check check (school in ('mendelu', 'vse', 'czu', 'peuni', 'vskk', 'savs', 'vso', 'stuba', 'uniag', 'tuzvo', 'paneurouni', 'vssvalzbety'));

-- 2. Writers ---------------------------------------------------------------------

-- track_daily_usage_v2 (20261117130100_school_writers.sql), the twelve schools.
create or replace function public.track_daily_usage_v2(
  p_student_id  text,
  p_school      text,
  p_faculty     text default null,
  p_platform    text default null,
  p_programme   text default null,
  p_app_version text default null
) returns void
language plpgsql
security definer
set search_path = public
as $_$
declare
  v_mendelu  boolean := p_school = 'mendelu';
  v_platform text := case when p_platform in ('extension','ios','android','web') then p_platform else null end;
  v_faculty  text := case when v_mendelu and upper(btrim(coalesce(p_faculty, ''))) in ('PEF','FRRMS','AF','ZF','LDF','ICV')
                      then upper(btrim(p_faculty)) end;
  v_programme text := case when v_mendelu and upper(btrim(coalesce(p_programme, ''))) ~ '^[A-Z]-[A-Z0-9]{1,10}$'
                       then upper(btrim(p_programme)) end;
  v_app_version text := case when btrim(coalesce(p_app_version, '')) ~ '^[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}$'
                         then btrim(p_app_version) end;
  v_day date := (now() at time zone 'Europe/Prague')::date;
begin
  if p_school is null or p_school not in ('mendelu', 'vse', 'czu', 'peuni', 'vskk', 'savs', 'vso', 'stuba', 'uniag', 'tuzvo', 'paneurouni', 'vssvalzbety') then
    raise exception 'unknown school' using errcode = '22023';
  end if;
  insert into public.daily_active_usage (student_id, usage_date, open_count, faculty, platform, programme, app_version, school)
  values (p_student_id, v_day, 1, v_faculty, v_platform, v_programme, v_app_version, p_school)
  on conflict (student_id, usage_date) do update
    set open_count  = public.daily_active_usage.open_count + 1,
        faculty     = coalesce(excluded.faculty,     public.daily_active_usage.faculty),
        platform    = coalesce(excluded.platform,    public.daily_active_usage.platform),
        programme   = coalesce(excluded.programme,   public.daily_active_usage.programme),
        -- An update installed mid-day: the newer call wins.
        app_version = coalesce(excluded.app_version, public.daily_active_usage.app_version)
    where public.daily_active_usage.school = excluded.school;
end $_$;

-- Same grants as track_daily_usage.
revoke all on function public.track_daily_usage_v2(text, text, text, text, text, text) from public;
grant execute on function public.track_daily_usage_v2(text, text, text, text, text, text) to anon, authenticated, service_role;

-- 3. Feature labels ----------------------------------------------------------------
--
-- track_feature_usage (20261130130000_feature_internship_ey_brno.sql), the same
-- body with the five new labels: released builds call it.

CREATE OR REPLACE FUNCTION "public"."track_feature_usage"("p_install_id" "text", "p_feature" "text") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
begin
  -- An unknown label is dropped rather than stored or raised: a future client
  -- sending a key this deployment has not learned yet must not error in a
  -- student's face over a counter.
  if p_feature not in ('map_dwell_3s','eduroam_wifi_configured','eduroam_profile_delivered','calendar_week_view','screen_calendar','screen_subjects','screen_menu','screen_search','screen_bulletin','screen_notifications','screen_internships','internship_click_ey','app_update_opened','study_aids_click_mendelu_app','study_aids_click_discord_b_oi','study_aids_click_discord_b_aii','screen_exams','screen_study_plan','screen_documents','screen_isic','screen_library','library_booking_made','reis_for_claude_guide_opened','critical_update_shown','critical_update_opened','project_data_opened','store_review_asked_exam','store_review_asked_file','internship_click_ey_brno','screen_popup','popup_open_is','school_enabled','page_sent','school_pages_sent') then
    return;
  end if;
  insert into public.feature_usage (install_id, usage_date, feature, hits)
  values (p_install_id, (now() at time zone 'Europe/Prague')::date, p_feature, 1)
  on conflict (install_id, usage_date, feature)
    do update set hits = public.feature_usage.hits + 1;
end;
$$;

-- track_feature_usage_v2, the same body with the twelve schools and the five
-- new labels.
create or replace function public.track_feature_usage_v2(
  p_install_id text,
  p_feature    text,
  p_school     text
) returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_school is null or p_school not in ('mendelu', 'vse', 'czu', 'peuni', 'vskk', 'savs', 'vso', 'stuba', 'uniag', 'tuzvo', 'paneurouni', 'vssvalzbety') then
    raise exception 'unknown school' using errcode = '22023';
  end if;
  if p_feature not in ('map_dwell_3s','eduroam_wifi_configured','eduroam_profile_delivered','calendar_week_view','screen_calendar','screen_subjects','screen_menu','screen_search','screen_bulletin','screen_notifications','screen_internships','internship_click_ey','app_update_opened','study_aids_click_mendelu_app','study_aids_click_discord_b_oi','study_aids_click_discord_b_aii','screen_exams','screen_study_plan','screen_documents','screen_isic','screen_library','library_booking_made','reis_for_claude_guide_opened','critical_update_shown','critical_update_opened','project_data_opened','store_review_asked_exam','store_review_asked_file','internship_click_ey_brno','screen_popup','popup_open_is','school_enabled','page_sent','school_pages_sent') then
    return;
  end if;
  insert into public.feature_usage (install_id, usage_date, feature, hits, school)
  values (p_install_id, (now() at time zone 'Europe/Prague')::date, p_feature, 1, p_school)
  on conflict (install_id, usage_date, feature)
    do update set hits = public.feature_usage.hits + 1
    where public.feature_usage.school = excluded.school;
end;
$$;

revoke all on function public.track_feature_usage_v2(text, text, text) from public;
grant execute on function public.track_feature_usage_v2(text, text, text) to anon, authenticated, service_role;

alter table public.feature_usage drop constraint feature_usage_feature_check;
alter table public.feature_usage add constraint feature_usage_feature_check
  check (feature in ('map_dwell_3s','eduroam_wifi_configured','eduroam_profile_delivered','calendar_week_view','screen_calendar','screen_subjects','screen_menu','screen_search','screen_bulletin','screen_notifications','screen_internships','internship_click_ey','app_update_opened','study_aids_click_mendelu_app','study_aids_click_discord_b_oi','study_aids_click_discord_b_aii','screen_exams','screen_study_plan','screen_documents','screen_isic','screen_library','library_booking_made','reis_for_claude_guide_opened','critical_update_shown','critical_update_opened','project_data_opened','store_review_asked_exam','store_review_asked_file','internship_click_ey_brno','screen_popup','popup_open_is','school_enabled','page_sent','school_pages_sent'));

-- 2, continued: submit_suggestion_v4 (20261117130100_school_writers.sql),
-- verbatim, the twelve schools. Reports from every school.
create or replace function public.submit_suggestion_v4(
  p_type            text,
  p_title           text,
  p_body            text,
  p_screen          text,
  p_school          text,
  p_contact         text  default null,
  p_ext_version     text  default '',
  p_browser_name    text  default '',
  p_browser_version text  default '',
  p_viewport        text  default '',
  p_diagnostics     jsonb default null,
  p_screenshot      text  default null,
  p_platform        text  default '',
  p_os_version      text  default ''
) returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_title      text := btrim(coalesce(p_title, ''));
  v_body       text := btrim(coalesce(p_body, ''));
  v_contact    text := nullif(btrim(coalesce(p_contact, '')), '');
  v_screen     text := btrim(coalesce(p_screen, ''));
  v_id         bigint;
  v_shot       bytea;
  v_diag       jsonb := p_diagnostics;
  v_shot_lost  boolean := false;
  v_recent     int;
begin
  if p_school is null or p_school not in ('mendelu', 'vse', 'czu', 'peuni', 'vskk', 'savs', 'vso', 'stuba', 'uniag', 'tuzvo', 'paneurouni', 'vssvalzbety') then
    return 'rejected';
  end if;
  if p_type is null or p_type not in ('bug', 'idea', 'other') then
    return 'rejected';
  end if;
  if char_length(v_title) < 1 or char_length(v_title) > 120 then
    return 'rejected';
  end if;
  if char_length(v_body) < 1 or char_length(v_body) > 2000 then
    return 'rejected';
  end if;
  if v_contact is not null and char_length(v_contact) > 120 then
    return 'rejected';
  end if;
  if char_length(v_screen) < 1 or char_length(v_screen) > 40 then
    return 'rejected';
  end if;

  if not public.check_and_log_suggestion_bucket(
    coalesce(nullif(btrim(p_browser_name), ''), 'unknown') || '|' ||
    coalesce(nullif(btrim(p_browser_version), ''), 'unknown')
  ) then
    return 'rejected';
  end if;

  insert into public.suggestions (
    type, title, body, contact, screen,
    ext_version, browser_name, browser_version, viewport,
    platform, os_version, school
  ) values (
    p_type, v_title, v_body, v_contact, v_screen,
    left(coalesce(p_ext_version, ''), 20),
    left(coalesce(p_browser_name, ''), 20),
    left(coalesce(p_browser_version, ''), 10),
    left(coalesce(p_viewport, ''), 20),
    left(btrim(coalesce(p_platform, '')), 20),
    left(btrim(coalesce(p_os_version, '')), 40),
    p_school
  ) returning id into v_id;

  -- Screenshot: decode, check, and hold to a GLOBAL budget of 30 an hour. The
  -- flood guard above is per browser|version and allows 100 an hour; at 600 KB
  -- each that is 60 MB an hour from one looping client, so images get their
  -- own, much smaller, allowance. It matters more now that they are kept.
  if p_screenshot is not null then
    begin
      v_shot := decode(p_screenshot, 'base64');
    exception when others then
      v_shot := null;
    end;
    if v_shot is null
       or octet_length(v_shot) > 614400
       or substring(v_shot from 1 for 3) <> '\xffd8ff'::bytea then
      v_shot := null;
    else
      perform pg_advisory_xact_lock(hashtext('suggestion_attachments.screenshot_budget'));
      select count(*) into v_recent
        from public.suggestion_attachments
       where has_screenshot and created_at > now() - interval '1 hour';
      if v_recent >= 30 then
        v_shot := null;
      end if;
    end if;
    v_shot_lost := v_shot is null;
  end if;

  if v_diag is not null and not (
       jsonb_typeof(v_diag) = 'object'
       and jsonb_typeof(v_diag -> 'entries') = 'array'
       and jsonb_array_length(v_diag -> 'entries') <= 50
       and octet_length(v_diag::text) <= 32768) then
    v_diag := null;
  end if;

  if v_shot is not null or v_diag is not null then
    insert into public.suggestion_attachments (suggestion_id, screenshot, diagnostics)
    values (v_id, v_shot, v_diag);
  end if;

  return case when v_shot_lost then 'ok_without_screenshot' else 'ok' end;
end;
$$;

-- Same grants as v3.
revoke all on function public.submit_suggestion_v4(text, text, text, text, text, text, text, text, text, text, jsonb, text, text, text) from public;
grant execute on function public.submit_suggestion_v4(text, text, text, text, text, text, text, text, text, text, jsonb, text, text, text) to anon, authenticated;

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
