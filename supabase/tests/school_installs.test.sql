-- 20261201120000_school_every_uis.sql and the two after it: the twelve UIS schools are accepted, the
-- new feature labels are whitelisted, and the admin-only school_installs card.
--
--   psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -v ON_ERROR_STOP=1 \
--     -f supabase/tests/school_installs.test.sql
--
-- Everything runs in one transaction and is rolled back.
begin;

-- Writers ---------------------------------------------------------------------------

-- every school of the profiles is accepted by all three writers, an unknown one still is not
do $$
declare v_r text; v_n int; v_s text;
begin
  set local role anon;
  perform public.track_daily_usage_v2('11111111-0000-0000-0000-000000000001', 'stuba', 'PEF', 'extension', 'B-OI', '5.9.0');
  perform public.track_daily_usage_v2('11111111-0000-0000-0000-000000000002', 'vssvalzbety', null, 'extension');
  perform public.track_feature_usage_v2('11111111-0000-0000-0000-000000000001', 'screen_popup', 'peuni');
  v_r := public.submit_suggestion_v4(p_type => 'bug', p_title => 'every-uis', p_body => 'body',
                                     p_screen => 'exams', p_school => 'paneurouni', p_platform => 'extension');
  if v_r is distinct from 'ok' then raise exception 'v4 from paneurouni answered %', v_r; end if;
  v_r := public.submit_suggestion_v4(p_type => 'bug', p_title => 'every-uis-bad', p_body => 'body',
                                     p_screen => 'exams', p_school => 'muni');
  if v_r is distinct from 'rejected' then raise exception 'v4 from muni answered %', v_r; end if;
  begin
    perform public.track_daily_usage_v2('11111111-0000-0000-0000-000000000003', 'euba', null, 'extension');
    raise exception 'track_daily_usage_v2 took euba';
  exception when sqlstate '22023' then null;
  end;
  begin
    perform public.track_feature_usage_v2('11111111-0000-0000-0000-000000000003', 'screen_popup', 'ukf');
    raise exception 'track_feature_usage_v2 took ukf';
  exception when sqlstate '22023' then null;
  end;
  reset role;

  -- outside MENDELU the database keeps no faculty or programme, whatever is sent
  select school into v_s from public.daily_active_usage
   where student_id = '11111111-0000-0000-0000-000000000001' and faculty is null and programme is null;
  if v_s is distinct from 'stuba' then raise exception 'stuba row: %', v_s; end if;
  select count(*) into v_n from public.feature_usage
   where install_id = '11111111-0000-0000-0000-000000000001' and feature = 'screen_popup' and school = 'peuni';
  if v_n is distinct from 1 then raise exception 'screen_popup from peuni stored % rows', v_n; end if;
  select school into v_s from public.suggestions where title = 'every-uis';
  if v_s is distinct from 'paneurouni' then raise exception 'report school %', v_s; end if;
  select count(*) into v_n from public.suggestions where title = 'every-uis-bad';
  if v_n is distinct from 0 then raise exception 'a report from muni was stored'; end if;
end $$;

-- the five new labels are stored by both feature writers; the column check takes them
do $$
declare v_n int;
begin
  set local role anon;
  perform public.track_feature_usage_v2('22222222-0000-0000-0000-000000000001', l, 'czu')
     from unnest(array['screen_popup', 'popup_open_is', 'school_enabled', 'page_sent', 'school_pages_sent']) l;
  perform public.track_feature_usage('22222222-0000-0000-0000-000000000002', 'page_sent');
  -- an older label still counts
  perform public.track_feature_usage_v2('22222222-0000-0000-0000-000000000001', 'internship_click_ey_brno', 'mendelu');
  reset role;
  select count(*) into v_n from public.feature_usage where install_id like '22222222-%';
  if v_n is distinct from 7 then raise exception 'expected 7 label rows, found %', v_n; end if;
  insert into public.feature_usage (install_id, usage_date, feature, school)
  values ('22222222-0000-0000-0000-000000000003', current_date, 'school_pages_sent', 'tuzvo');
  begin
    insert into public.feature_usage (install_id, usage_date, feature, school)
    values ('22222222-0000-0000-0000-000000000004', current_date, 'not_a_label', 'tuzvo');
    raise exception 'the column check took not_a_label';
  exception when check_violation then null;
  end;
  begin
    insert into public.daily_active_usage (student_id, school) values ('22222222-0000-0000-0000-000000000005', 'euba');
    raise exception 'the column check took euba';
  exception when check_violation then null;
  end;
end $$;

-- school_installs -------------------------------------------------------------------

-- grants: the checked RPC refuses a non-admin, the unchecked one is out of reach
do $$ begin
  set local role authenticated;
  begin
    perform public.school_installs();
    raise exception 'school_installs answered a non-admin';
  exception when others then
    if sqlerrm <> 'forbidden' then raise; end if;
  end;
  begin
    perform public.school_installs_unchecked();
    raise exception 'authenticated could call school_installs_unchecked';
  exception when insufficient_privilege then null;
  end;
  reset role;
  set local role anon;
  begin
    perform public.school_installs();
    raise exception 'anon could call school_installs';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.school_installs_unchecked();
    raise exception 'anon could call school_installs_unchecked';
  exception when insufficient_privilege then null;
  end;
  reset role;
end $$;

-- the numbers, on a clean table
delete from public.daily_active_usage;

do $$
declare
  v_today date := (now() at time zone 'Europe/Prague')::date;
  v_id text;
  v_j jsonb;
  v_row jsonb;
begin
  -- MENDELU: 8 installs today with a faculty, one more today that IS never
  -- named (no faculty on any day: usage_stats leaves it out, so does the card),
  -- and one on the dev server.
  for i in 1..8 loop
    v_id := 'aaaaaaaa-1111-0000-0000-' || lpad(i::text, 12, '0');
    insert into public.daily_active_usage (student_id, usage_date, faculty, platform, school)
    values (v_id, v_today, 'PEF', 'extension', 'mendelu');
  end loop;
  insert into public.daily_active_usage (student_id, usage_date, platform, school)
  values ('aaaaaaaa-1111-0000-0000-999999999999', v_today, 'extension', 'mendelu');
  insert into public.daily_active_usage (student_id, usage_date, faculty, platform, school)
  values ('aaaaaaaa-1111-0000-0000-888888888888', v_today, 'PEF', 'web', 'mendelu');

  -- ČZU: 6 installs, never a faculty (other schools never send one).
  -- 3 today, 2 more four days ago, 1 twenty days ago, and one 40 days ago (outside).
  for i in 1..3 loop
    insert into public.daily_active_usage (student_id, usage_date, platform, school)
    values ('cccccccc-1111-0000-0000-' || lpad(i::text, 12, '0'), v_today, 'extension', 'czu');
  end loop;
  insert into public.daily_active_usage (student_id, usage_date, platform, school)
  values ('cccccccc-1111-0000-0000-000000000004', v_today - 4, 'extension', 'czu'),
         ('cccccccc-1111-0000-0000-000000000005', v_today - 4, 'extension', 'czu'),
         ('cccccccc-1111-0000-0000-000000000006', v_today - 20, 'extension', 'czu'),
         ('cccccccc-1111-0000-0000-000000000007', v_today - 40, 'extension', 'czu');

  -- VŠE: one install today, under the floor.
  insert into public.daily_active_usage (student_id, usage_date, platform, school)
  values ('bbbbbbbb-1111-0000-0000-000000000001', v_today, 'extension', 'vse');

  v_j := public.school_installs_unchecked()::jsonb;
  -- largest first, MENDELU, ČZU, VŠE; a school with no rows is left out
  if jsonb_array_length(v_j -> 'schools') is distinct from 3 then raise exception 'schools: %', v_j; end if;
  if v_j #>> '{schools,0,school}' is distinct from 'mendelu'
     or v_j #>> '{schools,1,school}' is distinct from 'czu'
     or v_j #>> '{schools,2,school}' is distinct from 'vse' then
    raise exception 'order: %', v_j;
  end if;

  v_row := v_j #> '{schools,0}';
  if v_row is distinct from '{"school":"mendelu","today":8,"d7":8,"d30":8}'::jsonb then
    raise exception 'mendelu: %', v_row;
  end if;
  -- under 5 is -1; zero would be zero
  v_row := v_j #> '{schools,1}';
  if v_row is distinct from '{"school":"czu","today":-1,"d7":5,"d30":6}'::jsonb then
    raise exception 'czu: %', v_row;
  end if;
  v_row := v_j #> '{schools,2}';
  if v_row is distinct from '{"school":"vse","today":-1,"d7":-1,"d30":-1}'::jsonb then
    raise exception 'vse: %', v_row;
  end if;

end $$;

-- the admin gets it through the checked RPC
do $$
declare v_uid uuid := gen_random_uuid(); v_j jsonb;
begin
  insert into auth.users (id) values (v_uid);
  insert into public.societies (id, name, short_name, color, faculty_key)
  values ('installs_test', 'Test', 'Test', '#000000', 'pef');
  insert into public.spolky_accounts (email, association_id, association_name, role, user_id)
  values ('admin@test.invalid', 'installs_test', 'Test', 'reis_admin', v_uid);
  perform set_config('request.jwt.claims', json_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
  v_j := public.school_installs()::jsonb;
  reset role;
  if v_j #>> '{schools,0,school}' is distinct from 'mendelu' then raise exception 'admin read: %', v_j; end if;
end $$;

rollback;
