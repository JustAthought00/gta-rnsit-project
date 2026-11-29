begin;
select set_config('gta.hod',gen_random_uuid()::text,true);
select set_config('gta.hod_email','test-hod-' || current_setting('gta.hod') || '@rnsit.ac.in',true);
insert into public.faculty_registry(email,full_name,department,is_hod)
values(current_setting('gta.hod_email'),'Rollback test HoD','CSE',true);
insert into auth.users(id,email,raw_user_meta_data) values(current_setting('gta.hod')::uuid,current_setting('gta.hod_email'),'{}');
set local role service_role;
select public.activate_faculty(current_setting('gta.hod_email'),current_setting('gta.hod')::uuid);
reset role;
select set_config('request.jwt.claim.sub',current_setting('gta.hod'),true);
set local role authenticated;
select public.approve_department_faculty('test-approval@rnsit.ac.in','Test Approval');
do $$ begin
 begin
 update public.faculty_registry set is_hod=true where email='test-approval@rnsit.ac.in';
 raise exception 'FAIL: registry modification allowed';
 exception when insufficient_privilege then null;end;
 begin
 perform public.activate_faculty('test-approval@rnsit.ac.in',gen_random_uuid());
 raise exception 'FAIL: ordinary activation allowed';
 exception when insufficient_privilege then null;end;
end $$;
reset role;
do $$ begin
 if not exists(select 1 from public.faculty_registry where email='test-approval@rnsit.ac.in' and department='CSE' and not is_hod and user_id is null) then raise exception 'FAIL: scope or default role incorrect';end if;
end $$;
select set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
set local role authenticated;
do $$ begin
 begin
 perform public.approve_department_faculty('unauthorized@rnsit.ac.in','Test');
 raise exception 'FAIL: non-HoD approval allowed';
 exception when insufficient_privilege then null;end;
 if exists(select 1 from public.faculty_registry) then raise exception 'FAIL: registry leaked to unrelated user';end if;
end $$;
reset role;
select 'PASS: CSE scope, faculty-only assignment, registry protection, activation permission, non-HoD rejection and privacy' as result;
rollback;
