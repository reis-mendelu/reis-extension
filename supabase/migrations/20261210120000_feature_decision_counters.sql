-- Decision counters (2026-12-10, docs/superpowers/specs/2026-12-10-decision-counters-design.md):
-- sixteen labels, so three open decisions can be read from data. The map: how a
-- student got there (`map_from_lesson`, `map_from_tab`, `map_from_person`,
-- `map_from_event`, `map_room_searched`, `map_event_opened`,
-- `map_room_not_on_plan`). System notifications: on, and which kind was tapped
-- (`notifications_granted`, `notification_tapped_exam`,
-- `notification_tapped_novinky`, `notification_tapped_deadline`). Registration:
-- the funnel (`screen_registration`, `registration_added`,
-- `registration_refused`, `registration_unsent`, `registration_send_late`).
--
-- Each is the random install id, the school and a fixed label, once per app
-- session; nothing about which room, building, event, subject, notification or
-- time. No new table, no new identifier.
--
-- Additive and safe for every released build: a wider whitelist, nothing existing
-- changes, and no released build sends the new labels. Apply it BEFORE the build
-- that does. No begin/commit. Safe to re-run.

CREATE OR REPLACE FUNCTION "public"."track_feature_usage"("p_install_id" "text", "p_feature" "text") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
begin
  -- An unknown label is dropped rather than stored or raised: a future client
  -- sending a key this deployment has not learned yet must not error in a
  -- student's face over a counter.
  if p_feature not in ('map_dwell_3s','eduroam_wifi_configured','eduroam_profile_delivered','calendar_week_view','screen_calendar','screen_subjects','screen_menu','screen_search','screen_bulletin','screen_notifications','screen_exams','screen_study_plan','screen_documents','screen_isic','screen_library','library_booking_made','screen_internships','internship_click_ey','internship_click_ey_brno','app_update_opened','study_aids_click_mendelu_app','study_aids_click_discord_b_oi','study_aids_click_discord_b_aii','reis_for_claude_guide_opened','critical_update_shown','critical_update_opened','project_data_opened','store_review_asked_exam','store_review_asked_file','store_review_asked_open','screen_popup','popup_open_is','school_enabled','page_sent','school_pages_sent','screen_support','registration_send','registration_exemption_send','map_from_lesson','map_from_tab','map_from_person','map_from_event','map_room_searched','map_event_opened','map_room_not_on_plan','notifications_granted','notification_tapped_exam','notification_tapped_novinky','notification_tapped_deadline','screen_registration','registration_added','registration_refused','registration_unsent','registration_send_late') then
    return;
  end if;
  insert into public.feature_usage (install_id, usage_date, feature, hits)
  values (p_install_id, (now() at time zone 'Europe/Prague')::date, p_feature, 1)
  on conflict (install_id, usage_date, feature)
    do update set hits = public.feature_usage.hits + 1;
end;
$$;

-- track_feature_usage_v2 (20261201120000_school_every_uis.sql), the same body,
-- sixteen labels wider than 20261209130000_feature_registration_exemption_send.sql.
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
  if p_feature not in ('map_dwell_3s','eduroam_wifi_configured','eduroam_profile_delivered','calendar_week_view','screen_calendar','screen_subjects','screen_menu','screen_search','screen_bulletin','screen_notifications','screen_exams','screen_study_plan','screen_documents','screen_isic','screen_library','library_booking_made','screen_internships','internship_click_ey','internship_click_ey_brno','app_update_opened','study_aids_click_mendelu_app','study_aids_click_discord_b_oi','study_aids_click_discord_b_aii','reis_for_claude_guide_opened','critical_update_shown','critical_update_opened','project_data_opened','store_review_asked_exam','store_review_asked_file','store_review_asked_open','screen_popup','popup_open_is','school_enabled','page_sent','school_pages_sent','screen_support','registration_send','registration_exemption_send','map_from_lesson','map_from_tab','map_from_person','map_from_event','map_room_searched','map_event_opened','map_room_not_on_plan','notifications_granted','notification_tapped_exam','notification_tapped_novinky','notification_tapped_deadline','screen_registration','registration_added','registration_refused','registration_unsent','registration_send_late') then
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
  check (feature in ('map_dwell_3s','eduroam_wifi_configured','eduroam_profile_delivered','calendar_week_view','screen_calendar','screen_subjects','screen_menu','screen_search','screen_bulletin','screen_notifications','screen_exams','screen_study_plan','screen_documents','screen_isic','screen_library','library_booking_made','screen_internships','internship_click_ey','internship_click_ey_brno','app_update_opened','study_aids_click_mendelu_app','study_aids_click_discord_b_oi','study_aids_click_discord_b_aii','reis_for_claude_guide_opened','critical_update_shown','critical_update_opened','project_data_opened','store_review_asked_exam','store_review_asked_file','store_review_asked_open','screen_popup','popup_open_is','school_enabled','page_sent','school_pages_sent','screen_support','registration_send','registration_exemption_send','map_from_lesson','map_from_tab','map_from_person','map_from_event','map_room_searched','map_event_opened','map_room_not_on_plan','notifications_granted','notification_tapped_exam','notification_tapped_novinky','notification_tapped_deadline','screen_registration','registration_added','registration_refused','registration_unsent','registration_send_late'));
