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

rollback;
