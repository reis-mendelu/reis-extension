-- Venue counters (2026-12-04): what students open at S-klub Pixie and at Design
-- Lab MENDELU, so each can be told a number.
--
-- Seven labels, one per venue and per thing counted (a venue's count is handed
-- to that venue, so never a shared label): the card opened on the map, a menu
-- category tapped, directions or Instagram tapped, and (S-klub only) its tab in
-- the Jídelníček shown. The random install id, the school and a fixed label, one
-- row per install per day, once per app session. No new table, no new identifier,
-- and nothing records which category or which link.
--
-- Additive and safe for every released build: a wider whitelist, nothing existing
-- changes, and no released build sends the new labels. Apply before the build
-- that sends them (an unknown label is dropped silently). No begin/commit. Safe
-- to re-run. Dated after 20261209120000 (registration_send) so that its list,

    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
begin
  -- An unknown label is dropped rather than stored or raised: a future client
  -- sending a key this deployment has not learned yet must not error in a
  -- student's face over a counter.
  if p_feature not in ('map_dwell_3s','eduroam_wifi_configured','eduroam_profile_delivered','calendar_week_view','screen_calendar','screen_subjects','screen_menu','screen_search','screen_bulletin','screen_notifications','screen_internships','internship_click_ey','app_update_opened','study_aids_click_mendelu_app','study_aids_click_discord_b_oi','study_aids_click_discord_b_aii','screen_exams','screen_study_plan','screen_documents','screen_isic','screen_library','library_booking_made','reis_for_claude_guide_opened','critical_update_shown','critical_update_opened','project_data_opened','store_review_asked_exam','store_review_asked_file','internship_click_ey_brno','screen_popup','popup_open_is','school_enabled','page_sent','school_pages_sent','screen_support','store_review_asked_open','registration_send','venue_sklub_card','venue_sklub_menu','venue_sklub_link','venue_sklub_lunch','venue_designlab_card','venue_designlab_menu','venue_designlab_link') then
    return;
  end if;
  insert into public.feature_usage (install_id, usage_date, feature, hits)
  values (p_install_id, (now() at time zone 'Europe/Prague')::date, p_feature, 1)
  on conflict (install_id, usage_date, feature)
    do update set hits = public.feature_usage.hits + 1;
end;
$$;

-- track_feature_usage_v2 (20261201120000_school_every_uis.sql), the same body,
-- one label wider than 20261208120000_feature_store_review_open.sql.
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
  if p_feature not in ('map_dwell_3s','eduroam_wifi_configured','eduroam_profile_delivered','calendar_week_view','screen_calendar','screen_subjects','screen_menu','screen_search','screen_bulletin','screen_notifications','screen_internships','internship_click_ey','app_update_opened','study_aids_click_mendelu_app','study_aids_click_discord_b_oi','study_aids_click_discord_b_aii','screen_exams','screen_study_plan','screen_documents','screen_isic','screen_library','library_booking_made','reis_for_claude_guide_opened','critical_update_shown','critical_update_opened','project_data_opened','store_review_asked_exam','store_review_asked_file','internship_click_ey_brno','screen_popup','popup_open_is','school_enabled','page_sent','school_pages_sent','screen_support','store_review_asked_open','registration_send','venue_sklub_card','venue_sklub_menu','venue_sklub_link','venue_sklub_lunch','venue_designlab_card','venue_designlab_menu','venue_designlab_link') then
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
  check (feature in ('map_dwell_3s','eduroam_wifi_configured','eduroam_profile_delivered','calendar_week_view','screen_calendar','screen_subjects','screen_menu','screen_search','screen_bulletin','screen_notifications','screen_internships','internship_click_ey','app_update_opened','study_aids_click_mendelu_app','study_aids_click_discord_b_oi','study_aids_click_discord_b_aii','screen_exams','screen_study_plan','screen_documents','screen_isic','screen_library','library_booking_made','reis_for_claude_guide_opened','critical_update_shown','critical_update_opened','project_data_opened','store_review_asked_exam','store_review_asked_file','internship_click_ey_brno','screen_popup','popup_open_is','school_enabled','page_sent','school_pages_sent','screen_support','store_review_asked_open','registration_send','venue_sklub_card','venue_sklub_menu','venue_sklub_link','venue_sklub_lunch','venue_designlab_card','venue_designlab_menu','venue_designlab_link'));
