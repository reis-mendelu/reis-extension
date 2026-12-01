-- Send-page, part 2: submit_suggestion_v5, a report that may carry one IS
-- page (docs/superpowers/specs/2026-12-01-reis-on-every-uis-school-design.md §5).
-- Additive: v1–v4 stay as they are for released builds. No begin/commit.
--
-- submit_suggestion_v4 (20261201120100_school_every_uis_reports.sql), verbatim,
-- plus p_page_name and p_page (the cleaned page, gzipped, base64). No install
-- id, as before. Answers 'ok' | 'ok_without_screenshot' | 'ok_without_page'
-- (the report was kept but the page was refused: not gzip, over 2 MB, a bad
-- name, or the hourly page budget is spent) | 'ok_without_page_or_screenshot'
-- (both refused) | 'rejected'.

create or replace function public.submit_suggestion_v5(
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
  p_page_name       text  default null,
  p_page            text  default null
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

  -- The IS page (send-page): gzip, at most 2 MB, a name of reIS's own, and a
  -- GLOBAL budget of 30 an hour, the screenshots' reasoning at four times the
  -- size. Kept 30 days by its own prune (20261201130000_suggestion_pages.sql).
  if p_page is not null then
    begin
      v_page := decode(p_page, 'base64');
    exception when others then
      v_page := null;
    end;
    if v_page is null
       or p_page_name is null
       or p_page_name !~ '^[a-zA-Z]{1,40}$'
       or octet_length(v_page) > 2097152
       or substring(v_page from 1 for 2) <> '\x1f8b'::bytea then
      v_page := null;
    else
      perform pg_advisory_xact_lock(hashtext('suggestion_pages.budget'));
      select count(*) into v_recent
        from public.suggestion_pages
       where created_at > now() - interval '1 hour';
      if v_recent >= 30 then
        v_page := null;
      end if;
    end if;
    v_page_lost := v_page is null;
    if v_page is not null then
      insert into public.suggestion_pages (suggestion_id, page_name, page_gz)
      values (v_id, p_page_name, v_page);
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

revoke all on function public.submit_suggestion_v5(text, text, text, text, text, text, text, text, text, text, jsonb, text, text, text, text, text) from public;
grant execute on function public.submit_suggestion_v5(text, text, text, text, text, text, text, text, text, text, jsonb, text, text, text, text, text) to anon, authenticated;
