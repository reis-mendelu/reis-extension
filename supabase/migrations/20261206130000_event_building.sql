-- A campus event can be held in a whole building, with no hall named.
--
-- Societies often know the building and not the room ("Pro Dobro Vánoc" is in
-- budova Q, all over the ground floor). Until now venue_kind 'campus' required a
-- room_code (spolky_events_campus_room_chk), so such an event was saved as
-- 'offcampus' with a pin: the tap opened navigation instead of the campus map.
--
-- building_code is the building's letter as buildings.json names it ('Q', 'A',
-- 'Z'). The app highlights that building on the campus map; a code it does not
-- know is treated as no building.
--
-- Additive: one nullable column, and the campus rule is LOOSENED to "a room or
-- a building". Every existing row passes the new rule (it had a room). Released
-- builds select with '*' and ignore the column; a campus row with only a
-- building still carries the building's coordinate and name (the composer
-- writes both), so an old build shows it as a pin with a navigation link.
--
-- Deliberately no rule tying building_code to venue_kind 'campus': an old
-- console that edits such an event saves it as 'offcampus' and does not know
-- the column, so that rule would make the edit fail. The app reads
-- building_code only on a campus row. Safe to re-run.
alter table public.spolky_events
  add column if not exists building_code text;

alter table public.spolky_events
  drop constraint if exists spolky_events_building_code_format;
alter table public.spolky_events
  add constraint spolky_events_building_code_format
  check (building_code is null or building_code ~ '^[A-Z]$');

alter table public.spolky_events
  drop constraint if exists spolky_events_campus_place_chk;
alter table public.spolky_events
  add constraint spolky_events_campus_place_chk
  check (venue_kind <> 'campus' or room_code is not null or building_code is not null);

-- The old rule is now implied by nothing and would refuse a building-only row.
alter table public.spolky_events
  drop constraint if exists spolky_events_campus_room_chk;
