-- Send-page, part 3: submit_suggestion_v6, a report that may carry several IS
-- pages (docs/superpowers/specs/2026-12-01-reis-on-every-uis-school-design.md
-- §5.1, the whole-school mode). Additive: v1–v5 stay for released builds.
-- No begin/commit.
--
-- submit_suggestion_v5 (20261201130100_submit_suggestion_v5.sql), verbatim,
-- with p_page_name/p_page replaced by p_pages: a jsonb array of
-- {"name": "<reIS page id>", "gz": "<gzip, base64>"}. No install id. Answers
-- as v5: 'ok' | 'ok_without_screenshot' | 'ok_without_page' (the report was
-- kept but at least one page was refused) | 'ok_without_page_or_screenshot' |
-- 'rejected'.

create or replace function public.submit_suggestion_v6(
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
  p_os_version      text  default '',
  p_pages           jsonb default null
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
  v_page       bytea;
  v_page_lost  boolean := false;
  v_item       jsonb;
  v_name       text;
  v_total      bigint := 0;
  v_reports    int;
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

  -- IS pages (send-page): one from a screen reIS could not read, or every page
  -- reIS reads for a school (Profil, "Pomozte reIS s vaší školou"). Each is
  -- gzip, at most 2 MB, under a name of reIS's own; at most 12 a report and
  -- 8 MB in all. The budget is per REPORT, 30 an hour across everyone, so one
  -- whole-school send is never cut in half by its own pages. Kept 30 days by
  -- their own prune (20261201130000_suggestion_pages.sql).
  if p_pages is not null then
    if jsonb_typeof(p_pages) <> 'array' or jsonb_array_length(p_pages) > 12 then
      v_page_lost := true;
    else
      perform pg_advisory_xact_lock(hashtext('suggestion_pages.budget'));
      select count(distinct suggestion_id) into v_reports
        from public.suggestion_pages
       where created_at > now() - interval '1 hour';
      if v_reports >= 30 then
        v_page_lost := true;
      else
        for v_item in select * from jsonb_array_elements(p_pages) loop
          v_name := v_item ->> 'name';
          begin
            v_page := decode(v_item ->> 'gz', 'base64');
          exception when others then
            v_page := null;
          end;
          if v_page is null
             or v_name is null
             or v_name !~ '^[a-zA-Z]{1,40}$'
             or octet_length(v_page) > 2097152
             or substring(v_page from 1 for 2) <> '\x1f8b'::bytea
             or v_total + octet_length(v_page) > 8388608
             or exists (select 1 from public.suggestion_pages
                         where suggestion_id = v_id and page_name = v_name) then
            v_page_lost := true;
          else
            v_total := v_total + octet_length(v_page);
            insert into public.suggestion_pages (suggestion_id, page_name, page_gz)
            values (v_id, v_name, v_page);
          end if;
        end loop;
      end if;
    end if;
  end if;

  return case
    when v_page_lost and v_shot_lost then 'ok_without_page_or_screenshot'
    when v_page_lost then 'ok_without_page'
    when v_shot_lost then 'ok_without_screenshot'
    else 'ok'
  end;
end;
$$;

revoke all on function public.submit_suggestion_v6(text, text, text, text, text, text, text, text, text, text, jsonb, text, text, text, jsonb) from public;
grant execute on function public.submit_suggestion_v6(text, text, text, text, text, text, text, text, text, text, jsonb, text, text, text, jsonb) to anon, authenticated;
