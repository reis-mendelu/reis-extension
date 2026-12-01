begin;

-- v5 keeps a gzipped page with the report; no install id anywhere
do $$
declare v_r text; v_id bigint; v_n int; v_name text;
begin
  set local role anon;
  v_r := public.submit_suggestion_v5('bug', 'page-ok', 'body', 'exams', 'czu', null, '5.9.0',
                                     'Chrome', '131', '1280x800', null, null, 'web', 'macOS',
                                     'exams', encode('\x1f8b0800000000000003'::bytea, 'base64'));
  reset role;
  if v_r is distinct from 'ok' then raise exception 'v5 answered %', v_r; end if;
  select id into v_id from public.suggestions where title = 'page-ok';
  select count(*), max(page_name) into v_n, v_name from public.suggestion_pages where suggestion_id = v_id;
  if v_n <> 1 or v_name is distinct from 'exams' then raise exception 'page not kept: % %', v_n, v_name; end if;
  if exists (select 1 from information_schema.columns
              where table_name = 'suggestion_pages' and column_name like '%install%') then
    raise exception 'suggestion_pages has an install column';
  end if;
end $$;

-- a page that is not gzip, or has a bad name, is dropped and the report kept
do $$
declare v_r text; v_n int;
begin
  set local role anon;
  v_r := public.submit_suggestion_v5('bug', 'page-bad', 'body', 'exams', 'mendelu', null, '5.9.0',
                                     'Chrome', '131', '1280x800', null, null, 'web', 'macOS',
                                     'exams', encode('<html>'::bytea, 'base64'));
  if v_r is distinct from 'ok_without_page' then raise exception 'non-gzip answered %', v_r; end if;
  v_r := public.submit_suggestion_v5('bug', 'page-name', 'body', 'exams', 'mendelu', null, '5.9.0',
                                     'Chrome', '131', '1280x800', null, null, 'web', 'macOS',
                                     '../etc', encode('\x1f8b08'::bytea, 'base64'));
  reset role;
  if v_r is distinct from 'ok_without_page' then raise exception 'bad name answered %', v_r; end if;
  select count(*) into v_n from public.suggestions where title in ('page-bad', 'page-name');
  if v_n <> 2 then raise exception 'reports with a dropped page were not kept'; end if;
end $$;

-- pages go after 30 days by their own job; the report and its attachments stay
do $$
declare v_id bigint; v_n int;
begin
  select id into v_id from public.suggestions where title = 'page-ok';
  update public.suggestion_pages set created_at = now() - interval '31 days' where suggestion_id = v_id;
  insert into public.suggestion_attachments (suggestion_id, diagnostics)
    values (v_id, '{"entries":[]}'::jsonb);
  perform public.prune_suggestion_pages();
  select count(*) into v_n from public.suggestion_pages where suggestion_id = v_id;
  if v_n <> 0 then raise exception 'a 31-day-old page was kept'; end if;
  select count(*) into v_n from public.suggestion_attachments where suggestion_id = v_id;
  if v_n <> 1 then raise exception 'the page prune touched the attachments'; end if;
  if not exists (select 1 from cron.job where jobname = 'prune-suggestion-pages') then
    raise exception 'the page prune job is missing';
  end if;
  if has_function_privilege('anon', 'public.prune_suggestion_pages()', 'execute')
     or has_table_privilege('anon', 'public.suggestion_pages', 'select')
     or has_table_privilege('authenticated', 'public.suggestion_pages', 'insert') then
    raise exception 'suggestion_pages is reachable beyond the admin read';
  end if;
end $$;

rollback;
