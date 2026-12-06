-- Run after the migrations; rolls back.
begin;

insert into public.societies (id, name, short_name, color, faculty_key) values ('building_test', 'Building test', 'BT', '#000000', 'pef')
on conflict (id) do nothing;

-- a room, a whole building, and a place in town are all a venue
insert into public.spolky_events (association_id, title, category, date, venue_kind, room_code)
values ('building_test', 'room', 'party', current_date + 3, 'campus', 'BA39N1009');

insert into public.spolky_events (association_id, title, category, date, venue_kind, building_code, coord_lng, coord_lat, location)
values ('building_test', 'building', 'party', current_date + 3, 'campus', 'Q', 16.6136, 49.2097, 'Budova Q');

insert into public.spolky_events (association_id, title, category, date, venue_kind, coord_lng, coord_lat, location)
values ('building_test', 'town', 'party', current_date + 3, 'offcampus', 16.6, 49.19, 'Bar');

-- a campus event still needs one of the two
do $$
begin
  insert into public.spolky_events (association_id, title, category, date, venue_kind)
  values ('building_test', 'x', 'party', current_date + 3, 'campus');
  raise exception 'accepted a campus event with neither a room nor a building';
exception when check_violation then null;
end $$;

-- a building is one letter, as buildings.json names it
do $$
begin
  insert into public.spolky_events (association_id, title, category, date, venue_kind, building_code)
  values ('building_test', 'x', 'party', current_date + 3, 'campus', 'Budova Q');
  raise exception 'accepted a building name as a code';
exception when check_violation then null;
end $$;

-- the old room-only rule is gone, not merely shadowed
do $$
begin
  if exists (
    select 1 from pg_constraint
    where conrelid = 'public.spolky_events'::regclass and conname = 'spolky_events_campus_room_chk'
  ) then
    raise exception 'spolky_events_campus_room_chk still refuses a building-only event';
  end if;
end $$;

rollback;
