-- Run after the migrations; rolls back.
begin;

insert into public.menza_hours (outlet, lines_cz, lines_en)
  values ('Pizza', array['Po-Čt 8:00 - 15:00'], array['Mon-Thu 8:00 - 15:00']);

-- a student reads the hours
do $$
declare n int;
begin
  set local role anon;
  select count(*) into n from public.menza_hours where outlet = 'Pizza';
  reset role;
  if n <> 1 then raise exception 'anon saw % rows', n; end if;
end $$;

-- a student cannot set, change or remove hours
do $$
begin
  set local role anon;
  insert into public.menza_hours (outlet, lines_cz) values ('X', array['x']);
  raise exception 'anon set hours';
exception when insufficient_privilege then reset role;
end $$;
do $$
begin
  set local role anon;
  update public.menza_hours set lines_cz = array['changed'] where outlet = 'Pizza';
  reset role;
exception when insufficient_privilege then reset role;
end $$;
do $$
begin
  set local role anon;
  delete from public.menza_hours where outlet = 'Pizza';
  reset role;
exception when insufficient_privilege then reset role;
end $$;
do $$
begin
  if (select lines_cz[1] from public.menza_hours where outlet = 'Pizza') <> 'Po-Čt 8:00 - 15:00' then
    raise exception 'anon changed or removed the hours';
  end if;
end $$;

-- an empty line, or no line, is refused
do $$
begin
  insert into public.menza_hours (outlet, lines_cz) values ('X', array['']);
  raise exception 'an empty line was accepted';
exception when check_violation then null;
end $$;
do $$
begin
  insert into public.menza_hours (outlet, lines_cz) values ('X', '{}');
  raise exception 'no lines were accepted';
exception when check_violation then null;
end $$;

insert into public.societies (id, name, short_name, color, faculty_key) values
  ('reis', 'reIS', 'reIS', '#000000', 'mendelu'), ('esn', 'ESN', 'ESN', '#000000', 'mendelu')
on conflict (id) do nothing;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000ad01', 'admin@test'),
  ('00000000-0000-0000-0000-00000000e501', 'esn@test');
insert into public.spolky_accounts (email, association_id, association_name, role, user_id) values
  ('admin@test', 'reis', 'reIS', 'reis_admin', '00000000-0000-0000-0000-00000000ad01'),
  ('esn@test', 'esn', 'ESN', 'association', '00000000-0000-0000-0000-00000000e501');

-- a reis_admin sets (twice: the console's upsert) and removes hours; a society cannot
do $$
declare n int;
begin
  perform set_config('request.jwt.claims',
    '{"sub":"00000000-0000-0000-0000-00000000ad01","role":"authenticated"}', true);
  set local role authenticated;
  insert into public.menza_hours (outlet, lines_cz) values ('KA', array['Po-Čt 11:30-14:00'])
    on conflict (outlet) do update set lines_cz = excluded.lines_cz, lines_en = excluded.lines_en;
  insert into public.menza_hours (outlet, lines_cz) values ('KA', array['Po-Čt 11:30-14:30'])
    on conflict (outlet) do update set lines_cz = excluded.lines_cz, lines_en = excluded.lines_en;
  delete from public.menza_hours where outlet = 'Pizza';
  reset role;
  select count(*) into n from public.menza_hours where outlet in ('Pizza', 'KA');
  if n <> 1 then raise exception 'admin set/remove left % rows, want 1', n; end if;
  if (select lines_cz[1] from public.menza_hours where outlet = 'KA') <> 'Po-Čt 11:30-14:30' then
    raise exception 'upsert kept the old hours';
  end if;
end $$;

do $$
begin
  perform set_config('request.jwt.claims',
    '{"sub":"00000000-0000-0000-0000-00000000e501","role":"authenticated"}', true);
  set local role authenticated;
  insert into public.menza_hours (outlet, lines_cz) values ('JAK', array['x']);
  raise exception 'a society set hours';
exception when insufficient_privilege then reset role;
end $$;

do $$
begin
  perform set_config('request.jwt.claims',
    '{"sub":"00000000-0000-0000-0000-00000000e501","role":"authenticated"}', true);
  set local role authenticated;
  update public.menza_hours set lines_cz = array['changed'] where outlet = 'KA';
  reset role;
  if (select lines_cz[1] from public.menza_hours where outlet = 'KA') <> 'Po-Čt 11:30-14:30' then
    raise exception 'a society changed the hours';
  end if;
end $$;

rollback;
