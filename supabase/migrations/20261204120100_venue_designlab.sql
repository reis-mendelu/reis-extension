-- Design Lab MENDELU on the map: a venue and a society account, the second
-- venue after S-klub Pixie (20261109120000_venues.sql).
--
-- Design Lab is the faculty's (LDF) building F10 on the Černá Pole campus: an
-- espresso bar and gallery on the ground floor with a terrace, teaching and
-- conference space upstairs, run as a place for students, exhibitions and
-- events. Facts from ldf.mendelu.cz/design-lab-mendelu/ (hours, rental and
-- exhibition prices, Instagram), checked 2026-12-04.
--
-- PLACEHOLDERS, to be replaced in Supabase by whoever runs the espresso bar:
--   * the espresso bar's menu: the page lists none, so the items are plain
--     drink names with a price of '–' (the card shows it as it is);
--   * the pin's position: the footprint of the container building as the
--     OpenStreetMap basemap draws it (a ~9 x 12 m rectangle between building C
--     and building T, the place the architects' article describes), read off
--     reIS's own map at zoom 19. Not surveyed: check it on the campus;
--   * no photos yet (the venue-photos bucket is written with the service role);
--   * no logo yet: the society shows its glyph tile until one is uploaded.
-- The hours are the espresso bar's; the page gives none for the building.
--
-- The society is the venue's account for posting events: the venue card lists
-- its next events, and the login (designlab, created in the admin console like
-- every society's) posts them. Not auto-followed by anyone.
--
-- Additive and safe for every released build: two rows. Safe to re-run.
-- supabase/tests/venues.test.sql checks the seeded rows.

insert into public.societies (id, name, short_name, color, faculty_key, instagram, sort_order)
values ('designlab', 'Design Lab MENDELU', 'Design Lab', '#3d3d3d', 'ldf', 'design_lab_mendelu', 90)
on conflict (id) do nothing;

insert into public.venues (id, association_id, title, kind, place, address, room_code, coord_lng, coord_lat, hours, lunch, menu, photos, url, instagram, prices_checked, sort_order)
values (
  'designlab',
  'designlab',
  'Design Lab MENDELU',
  '{"cz": "Espresso bar", "en": "Espresso bar"}'::jsonb,
  '{"cz": "Budova F10", "en": "Building F10"}'::jsonb,
  '{"cz": "Kampus Černá Pole · mezi budovami C a T", "en": "Černá Pole campus · between buildings C and T"}'::jsonb,
  null,
  16.61667,
  49.21200,
  '[{"day": 1, "open": "07:30", "close": "18:00"}, {"day": 2, "open": "07:30", "close": "18:00"}, {"day": 3, "open": "07:30", "close": "18:00"}, {"day": 4, "open": "07:30", "close": "18:00"}, {"day": 5, "open": "07:30", "close": "15:00"}]'::jsonb,
  null,
  '[{"id": "espresso", "title": {"cz": "Espresso bar", "en": "Espresso bar"}, "photo": null, "items": [{"name": "Espresso", "price": "–"}, {"name": "Cappuccino", "price": "–"}, {"name": "Caffè Latte", "price": "–"}, {"name": "Čaj", "price": "–"}]}, {"id": "rental", "title": {"cz": "Pronájem a výstavy", "en": "Rental & exhibitions"}, "photo": null, "items": [{"name": "Prostory v 2. NP, den 8–16 h (bez DPH)", "price": 5000}, {"name": "Každá další hodina (bez DPH)", "price": 1000}, {"name": "Výstava MENDELU, 2 týdny (bez DPH)", "price": 10000}, {"name": "Výstava externí, 2 týdny (bez DPH)", "price": 20000}]}]'::jsonb,
  '{}',
  'https://ldf.mendelu.cz/design-lab-mendelu/',
  'design_lab_mendelu',
  '2026-12-04',
  10
)
on conflict (id) do nothing;
