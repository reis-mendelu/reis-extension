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

-- over 2 MB, or past the hourly budget of 30, the page is dropped and the report kept
do $$
declare v_r text; v_big text;
begin
  v_big := encode('\x1f8b'::bytea || decode(repeat('00', 2097152), 'hex'), 'base64');
  set local role anon;
  v_r := public.submit_suggestion_v5('bug', 'page-big', 'body', 'exams', 'mendelu', null, '5.9.0',
                                     'Chrome', '131', '1280x800', null, null, 'web', 'macOS',
                                     'exams', v_big);
  reset role;
  if v_r is distinct from 'ok_without_page' then raise exception 'over 2 MB answered %', v_r; end if;

  insert into public.suggestion_pages (suggestion_id, page_name, page_gz)
    select s.id, repeat('p', g), '\x1f8b00'::bytea
      from public.suggestions s, generate_series(1, 30) g
     where s.title = 'page-bad';
  set local role anon;
  v_r := public.submit_suggestion_v5('bug', 'page-budget', 'body', 'exams', 'mendelu', null, '5.9.0',
                                     'Chrome', '131', '1280x800', null, null, 'web', 'macOS',
                                     'exams', encode('\x1f8b0800'::bytea, 'base64'));
  reset role;
  if v_r is distinct from 'ok_without_page' then raise exception 'past the budget answered %', v_r; end if;
  if not exists (select 1 from public.suggestions where title = 'page-budget') then
    raise exception 'the report past the page budget was not kept';
  end if;
  delete from public.suggestion_pages
   where suggestion_id = (select id from public.suggestions where title = 'page-bad');
end $$;

-- pages go after 30 days by their own job; the report and its attachments stay
do $$
declare v_id bigint; v_n int;
begin
  select id into v_id from public.suggestions where title = 'page-ok';
  update public.suggestion_pages set created_at = now() - interval '30 days' where suggestion_id = v_id;
  insert into public.suggestion_attachments (suggestion_id, diagnostics)
    values (v_id, '{"entries":[]}'::jsonb);
  perform public.prune_suggestion_pages();
  select count(*) into v_n from public.suggestion_pages where suggestion_id = v_id;
  if v_n <> 0 then raise exception 'a 30-day-old page was kept'; end if;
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

-- v6: several pages in one report; a refused one is dropped, the rest kept
do $$
declare v_r text; v_id bigint; v_n int; v_gz text := encode('\x1f8b0800'::bytea, 'base64');
begin
  set local role anon;
  v_r := public.submit_suggestion_v6('bug', 'school-pages', 'body', 'profile', 'czu', null, '5.9.0',
                                     'Chrome', '131', '1280x800', null, null, 'web', 'macOS',
                                     jsonb_build_array(
                                       jsonb_build_object('name', 'exams', 'gz', v_gz),
                                       jsonb_build_object('name', 'schedule', 'gz', v_gz),
                                       jsonb_build_object('name', 'bad name', 'gz', v_gz),
                                       jsonb_build_object('name', 'portal', 'gz', encode('<html>'::bytea, 'base64'))));
  reset role;
  if v_r is distinct from 'ok_without_page' then raise exception 'v6 answered %', v_r; end if;
  select id into v_id from public.suggestions where title = 'school-pages';
  if (select array_agg(page_name order by page_name) from public.suggestion_pages
       where suggestion_id = v_id) is distinct from array['exams', 'schedule'] then
    raise exception 'v6 did not keep exactly exams and schedule';
  end if;

  set local role anon;
  v_r := public.submit_suggestion_v6('bug', 'school-pages-13', 'body', 'profile', 'czu', null, '5.9.0',
                                     'Chrome', '131', '1280x800', null, null, 'web', 'macOS',
                                     (select jsonb_agg(jsonb_build_object('name', repeat('a', g), 'gz', v_gz))
                                        from generate_series(1, 13) g));
  reset role;
  if v_r is distinct from 'ok_without_page' then raise exception '13 pages answered %', v_r; end if;
  if exists (select 1 from public.suggestion_pages p join public.suggestions s on s.id = p.suggestion_id
              where s.title = 'school-pages-13') then
    raise exception 'more than 12 pages were kept';
  end if;
  -- twelve pages are fine
  set local role anon;
  v_r := public.submit_suggestion_v6('bug', 'school-pages-12', 'body', 'profile', 'czu', null, '5.9.0',
                                     'Chrome', '131', '1280x800', null, null, 'web', 'macOS',
                                     (select jsonb_agg(jsonb_build_object('name', repeat('a', g), 'gz', v_gz))
                                        from generate_series(1, 12) g));
  reset role;
  if v_r is distinct from 'ok' then raise exception '12 pages answered %', v_r; end if;
  select count(*) into v_n from public.suggestion_pages p join public.suggestions s on s.id = p.suggestion_id
   where s.title = 'school-pages-12';
  if v_n <> 12 then raise exception '12 pages kept %', v_n; end if;

  -- 8 MB in all: five 1.9 MB pages keep four, drop the fifth, keep the report
  set local role anon;
  v_r := public.submit_suggestion_v6('bug', 'school-pages-big', 'body', 'profile', 'czu', null, '5.9.0',
                                     'Chrome', '131', '1280x800', null, null, 'web', 'macOS',
                                     (select jsonb_agg(jsonb_build_object('name', repeat('b', g),
                                        'gz', encode('\x1f8b'::bytea || decode(repeat('00', 1992294), 'hex'), 'base64')))
                                        from generate_series(1, 5) g));
  reset role;
  if v_r is distinct from 'ok_without_page' then raise exception 'over 8 MB answered %', v_r; end if;
  select count(*) into v_n from public.suggestion_pages p join public.suggestions s on s.id = p.suggestion_id
   where s.title = 'school-pages-big';
  if v_n <> 4 then raise exception 'over 8 MB kept % pages, expected 4', v_n; end if;

  if not has_function_privilege('anon', 'public.submit_suggestion_v6(text,text,text,text,text,text,text,text,text,text,jsonb,text,text,text,jsonb)', 'execute') then
    raise exception 'anon cannot call v6';
  end if;
end $$;

-- v6's budget is per report: 30 reports with pages in the hour refuse the next one's pages
do $$
declare v_r text;
begin
  delete from public.suggestion_pages;
  insert into public.suggestions (type, title, body, screen, school)
    select 'bug', 'budget-' || g, 'body', 'profile', 'czu' from generate_series(1, 30) g;
  insert into public.suggestion_pages (suggestion_id, page_name, page_gz)
    select s.id, 'exams', '\x1f8b00'::bytea
      from public.suggestions s where s.title like 'budget-%';
  set local role anon;
  v_r := public.submit_suggestion_v6('bug', 'school-pages-budget', 'body', 'profile', 'czu', null, '5.9.0',
                                     'Chrome', '131', '1280x800', null, null, 'web', 'macOS',
                                     jsonb_build_array(jsonb_build_object('name', 'exams',
                                       'gz', encode('\x1f8b0800'::bytea, 'base64'))));
  reset role;
  if v_r is distinct from 'ok_without_page' then raise exception 'past the report budget answered %', v_r; end if;
  if not exists (select 1 from public.suggestions where title = 'school-pages-budget') then
    raise exception 'the report past the budget was not kept';
  end if;
end $$;

rollback;
