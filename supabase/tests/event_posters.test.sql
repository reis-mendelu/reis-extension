-- Run after the migrations; rolls back.
begin;

-- the bucket is public and takes only JPEG or WebP
do $$
declare b record;
begin
  select public, allowed_mime_types into b from storage.buckets where id = 'event-posters';
  if not found or not b.public then raise exception 'event-posters is missing or not public'; end if;
  if b.allowed_mime_types <> array['image/jpeg', 'image/webp'] then
    raise exception 'event-posters takes %', b.allowed_mime_types;
  end if;
end $$;

-- a path is accepted, a URL or a climb out of the bucket is refused
insert into public.societies (id, name, short_name, color, faculty_key) values ('poster_test', 'Poster test', 'PT', '#000000', 'pef')
on conflict (id) do nothing;

insert into public.spolky_events (association_id, title, category, date, venue_kind, image_path)
values ('poster_test', 'ok', 'party', current_date + 3, 'tba', 'poster_test/ok.webp');

do $$
begin
  insert into public.spolky_events (association_id, title, category, date, venue_kind, image_path)
  values ('poster_test', 'x', 'party', current_date + 3, 'tba', 'https://example.com/p.jpg');
  raise exception 'accepted a URL as a poster path';
exception when check_violation then null;
end $$;

do $$
begin
  insert into public.spolky_events (association_id, title, category, date, venue_kind, image_path)
  values ('poster_test', 'x', 'party', current_date + 3, 'tba', 'a/../../society-logos/x.png');
  raise exception 'accepted a path out of the bucket';
exception when check_violation then null;
end $$;

do $$
begin
  insert into public.spolky_events (association_id, title, category, date, venue_kind, image_path)
  values ('poster_test', 'x', 'party', current_date + 3, 'tba', 'poster_test//x.webp');
  raise exception 'accepted a double slash in a poster path';
exception when check_violation then null;
end $$;

do $$
begin
  insert into public.spolky_events (association_id, title, category, date, venue_kind, image_path)
  values ('poster_test', 'x', 'party', current_date + 3, 'tba', '/poster_test/x.webp');
  raise exception 'accepted a leading slash in a poster path';
exception when check_violation then null;
end $$;

-- nobody but the service role writes posters: RLS is on, no policy names the
-- bucket, and no write policy on storage.objects leaves its bucket open
do $$
declare p record;
begin
  if not (select relrowsecurity from pg_class where oid = 'storage.objects'::regclass) then
    raise exception 'RLS is off on storage.objects';
  end if;
  for p in
    select policyname, cmd, coalesce(qual, '') || ' ' || coalesce(with_check, '') as rule
    from pg_policies where schemaname = 'storage' and tablename = 'objects'
  loop
    if p.rule like '%event-posters%' then
      raise exception 'policy % (%) names event-posters', p.policyname, p.cmd;
    end if;
    if p.cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL') and p.rule not like '%bucket_id = %' then
      raise exception 'write policy % is not scoped to a bucket', p.policyname;
    end if;
  end loop;
end $$;

rollback;
