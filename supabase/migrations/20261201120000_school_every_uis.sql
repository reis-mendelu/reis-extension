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
-- Three files, applied in order: this one (1, 2 for the daily count and the
-- feature counters, 3), _school_every_uis_reports (2 for submit_suggestion_v4)
-- and _school_installs (4).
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
