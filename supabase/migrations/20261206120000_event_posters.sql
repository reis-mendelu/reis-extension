-- RE-007: an event can carry its poster.
--
-- Additive only: one nullable column and one new public bucket. Released builds
-- select spolky_events with '*' and ignore a column they do not know; nothing
-- existing changes. Safe to re-run.
--
-- The column holds a PATH in the event-posters bucket ('supef/pro-dobro-vanoc.webp'),
-- never a URL, as venues.photos and societies.logo_path do: the app builds the
-- URL itself (src/api/mapEvents.ts, eventPosterUrl) and refuses anything else,
-- so a row can never make a student's device load an image from another host.
alter table public.spolky_events
  add column if not exists image_path text
  check (
    image_path is null
    or (
      image_path ~ '^[A-Za-z0-9][A-Za-z0-9/_.-]*$'
      and position('..' in image_path) = 0
      and position('//' in image_path) = 0
      and length(image_path) <= 200
    )
  );

-- Posters: a public bucket, as venue-photos. JPEG or WebP, 1 MB each (a 4:5
-- poster at 1080x1350 as WebP is 150-400 KB). Read: public, which is what a
-- public bucket is; nothing is listed or written through it by a student.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('event-posters', 'event-posters', true, 1048576, array['image/jpeg', 'image/webp'])
on conflict (id) do nothing;

-- Writes: the service role only (reIS staff, Claude in Supabase), which bypasses
-- RLS. storage.objects has RLS on, and every policy on it names its own bucket
-- (checked in prod 2026-12-06: tutorial-images, society-logos), so with none
-- naming event-posters, anon and authenticated can neither insert, update nor
-- delete here (supabase/tests/event_posters.test.sql pins it). No write policy here: creating one on storage.objects needs its owner,
-- supabase_storage_admin, which the release's db push is not (same as
-- venue-photos in 20261109120000_venues.sql). A reis_admin upload from the
-- console would need that policy added in the dashboard by its owner.
