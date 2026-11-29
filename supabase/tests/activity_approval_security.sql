-- Synthetic fixtures and all changes roll back at the end.
begin;
select set_config('test.student',gen_random_uuid()::text,true), set_config('test.faculty',gen_random_uuid()::text,true), set_config('test.other',gen_random_uuid()::text,true), set_config('test.event',gen_random_uuid()::text,true), set_config('test.fac_event',gen_random_uuid()::text,true);
insert into auth.users(id,email,raw_user_meta_data) values
 (current_setting('test.student')::uuid,current_setting('test.student')||'@example.invalid','{}'),
 (current_setting('test.faculty')::uuid,current_setting('test.faculty')||'@example.invalid','{}'),
 (current_setting('test.other')::uuid,current_setting('test.other')||'@example.invalid','{}');
update public.profiles set role='teacher' where user_id=current_setting('test.faculty')::uuid;
select set_config('request.jwt.claim.sub',current_setting('test.student'),true);
set local role authenticated;
insert into public.activities(id,user_id,title,category,approval_status) values (current_setting('test.event')::uuid,auth.uid(),'Security test','test','pending');
do $$ begin
 begin update public.activities set approval_status='approved' where id=current_setting('test.event')::uuid; raise exception 'FAIL: student self-approved'; exception when insufficient_privilege then null; end;
 begin insert into public.activities(user_id,title,category,approval_status) values(auth.uid(),'Invalid','test','approved'); raise exception 'FAIL: student inserted approved'; exception when insufficient_privilege then null; end;
 begin update public.activities set user_id=current_setting('test.faculty')::uuid where id=current_setting('test.event')::uuid; raise exception 'FAIL: ownership transfer'; exception when insufficient_privilege then null; end;
end $$;
reset role;
select set_config('request.jwt.claim.sub',current_setting('test.other'),true);
set local role authenticated;
do $$ declare n integer; begin update public.activities set title='Unauthorized' where id=current_setting('test.event')::uuid; get diagnostics n=row_count; if n<>0 then raise exception 'FAIL: unrelated student edited'; end if; end $$;
reset role;
select set_config('request.jwt.claim.sub',current_setting('test.faculty'),true);
set local role authenticated;
insert into public.activities(id,user_id,title,category,approval_status) values(current_setting('test.fac_event')::uuid,auth.uid(),'Faculty event','test','approved');
update public.activities set approval_status='approved' where id=current_setting('test.event')::uuid;
do $$ begin
 if not exists(select 1 from public.activities where id=current_setting('test.event')::uuid and approval_status='approved') then raise exception 'FAIL: faculty approval'; end if;
 update public.activities set title='Faculty edit' where id=current_setting('test.fac_event')::uuid;
 if not exists(select 1 from public.activities where id=current_setting('test.fac_event')::uuid and approval_status='pending') then raise exception 'FAIL: faculty edit did not require review'; end if;
 begin update public.activities set approval_status='approved' where id=current_setting('test.fac_event')::uuid; raise exception 'FAIL: faculty self-approval'; exception when insufficient_privilege then null; end;
end $$;
reset role;
select set_config('request.jwt.claim.sub',current_setting('test.student'),true);
set local role authenticated;
update public.activities set title='Edited event' where id=current_setting('test.event')::uuid;
do $$ begin if not exists(select 1 from public.activities where id=current_setting('test.event')::uuid and approval_status='pending') then raise exception 'FAIL: edited event remained approved'; end if; end $$;
reset role;
select set_config('request.jwt.claim.sub',current_setting('test.faculty'),true);
set local role authenticated;
do $$ begin
 begin update public.activities set approval_status='approved',title='Tampered' where id=current_setting('test.event')::uuid; raise exception 'FAIL: reviewer changed details'; exception when insufficient_privilege then null; end;
 update public.activities set approval_status='rejected' where id=current_setting('test.event')::uuid;
 if not exists(select 1 from public.activities where id=current_setting('test.event')::uuid and approval_status='rejected') then raise exception 'FAIL: faculty rejection'; end if;
end $$;
reset role;
select 'PASS: event approval authorization and re-review' as result;
rollback;
