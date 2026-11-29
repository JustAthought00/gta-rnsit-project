-- Run as postgres after the migration. Test-only records and all writes roll back.
-- No emails are sent: fixtures are inserted directly in auth.users inside this transaction.
begin;
select set_config('gta.test_user', gen_random_uuid()::text, true);
insert into auth.users (id, email, raw_user_meta_data)
values (current_setting('gta.test_user')::uuid,
        current_setting('gta.test_user') || '@rnsit.ac.in',
        '{"full_name":"Role security test","role":"teacher"}'::jsonb);

do $$ begin
  if not exists (select 1 from public.profiles
      where user_id = current_setting('gta.test_user')::uuid and role = 'student') then
    raise exception 'FAIL: signup must create a student despite role metadata';
  end if;
end $$;
-- Exercise the direct INSERT path too, without disturbing any existing user.
delete from public.profiles where user_id = current_setting('gta.test_user')::uuid;
select set_config('request.jwt.claim.sub', current_setting('gta.test_user'), true);
select set_config('request.jwt.claims', json_build_object('sub', current_setting('gta.test_user'), 'role', 'authenticated')::text, true);
set local role authenticated;

do $$ begin
  begin
    insert into public.profiles(user_id, full_name, email, role)
    values (auth.uid(), 'Test', 'test@example.invalid', 'teacher');
    raise exception 'FAIL: direct faculty insert allowed';
  exception when insufficient_privilege then null; end;

  insert into public.profiles(user_id, full_name, email)
  values (auth.uid(), 'Test', 'test@example.invalid');

  begin
    update public.profiles set role = 'teacher' where user_id = auth.uid();
    raise exception 'FAIL: self promotion allowed';
  exception when insufficient_privilege then null; end;

  begin
    insert into public.profiles(user_id, full_name, email, role)
    values (auth.uid(), 'Test', 'test@example.invalid', 'teacher')
    on conflict (user_id) do update set role = excluded.role;
    raise exception 'FAIL: upsert promotion allowed';
  exception when insufficient_privilege then null; end;

  -- The old frontend includes unchanged role in every save. It must still work.
  update public.profiles set bio = 'Profile edits work', role = 'student'
    where user_id = auth.uid();
  if not exists (select 1 from public.profiles where user_id = auth.uid()
      and role = 'student' and bio = 'Profile edits work') then
    raise exception 'FAIL: ordinary profile edit failed';
  end if;

  begin
    update public.profiles set user_id = gen_random_uuid() where user_id = auth.uid();
    raise exception 'FAIL: ownership reassignment allowed';
  exception when insufficient_privilege then null; end;
end $$;

reset role;
set local role service_role;
update public.profiles set role = 'teacher'
  where user_id = current_setting('gta.test_user')::uuid;
reset role;
insert into public.faculty_registry(email,full_name,department,user_id)
values (current_setting('gta.test_user') || '@rnsit.ac.in','Test Faculty','QA',current_setting('gta.test_user')::uuid);
set local role authenticated;
do $$ begin
  if not exists (select 1 from public.profiles where user_id = auth.uid() and role = 'teacher') then
    raise exception 'FAIL: trusted faculty assignment failed';
  end if;
  update public.profiles set bio = 'Faculty edit works', role = 'teacher'
    where user_id = auth.uid();
  if not exists (select 1 from public.profiles where user_id = auth.uid() and bio = 'Faculty edit works') then
    raise exception 'FAIL: faculty profile edit failed';
  end if;
  begin
    update public.profiles set role = 'student' where user_id = auth.uid();
    raise exception 'FAIL: self demotion allowed';
  exception when insufficient_privilege then null; end;
  insert into public.teachers(user_id, full_name, email)
    values (auth.uid(), 'Test Faculty', 'test@example.invalid');
  insert into public.activities(user_id, title, category, approval_status)
    values (auth.uid(), 'Test Faculty Event', 'test', 'approved');
end $$;
reset role;
select 'PASS: signup, insert, update, upsert, ownership, normal saves, trusted assignment, faculty directory and event permissions' as result;
rollback;
