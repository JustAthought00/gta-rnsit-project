begin;
select set_config('test.owner',gen_random_uuid()::text,true),set_config('test.reviewer',gen_random_uuid()::text,true),set_config('test.other',gen_random_uuid()::text,true),set_config('test.event',gen_random_uuid()::text,true);
insert into auth.users(id,email,raw_user_meta_data) values
 (current_setting('test.owner')::uuid,current_setting('test.owner')||'@example.invalid','{}'),
 (current_setting('test.reviewer')::uuid,current_setting('test.reviewer')||'@example.invalid','{}'),
 (current_setting('test.other')::uuid,current_setting('test.other')||'@example.invalid','{}');
update public.profiles set role='teacher' where user_id in (current_setting('test.reviewer')::uuid,current_setting('test.other')::uuid);
insert into public.teachers(user_id,full_name,email) values
 (current_setting('test.reviewer')::uuid,'Reviewer',current_setting('test.reviewer')||'@example.invalid'),
 (current_setting('test.other')::uuid,'Other',current_setting('test.other')||'@example.invalid');
select set_config('request.jwt.claim.sub',current_setting('test.owner'),true);
set local role authenticated;
do $$ begin
 begin insert into public.activities(user_id,title,category,approval_status,requested_reviewer_id) values(auth.uid(),'Invalid','test','pending',auth.uid()); raise exception 'FAIL: self reviewer'; exception when insufficient_privilege then null; end;
 begin insert into public.activities(user_id,title,category,approval_status,requested_reviewer_id) values(auth.uid(),'Invalid','test','pending',gen_random_uuid()); raise exception 'FAIL: unknown reviewer'; exception when insufficient_privilege then null; end;
end $$;
insert into public.activities(id,user_id,title,category,approval_status,requested_reviewer_id) values(current_setting('test.event')::uuid,auth.uid(),'Review test','test','pending',current_setting('test.reviewer')::uuid);
reset role;
select set_config('request.jwt.claim.sub',current_setting('test.other'),true);
set local role authenticated;
do $$ begin
 begin update public.activities set approval_status='approved' where id=current_setting('test.event')::uuid; raise exception 'FAIL: wrong faculty approved'; exception when insufficient_privilege then null; end;
 begin update public.activities set requested_reviewer_id=auth.uid(),approval_status='approved' where id=current_setting('test.event')::uuid; raise exception 'FAIL: reviewer reassignment'; exception when insufficient_privilege then null; end;
end $$;
reset role;
select set_config('request.jwt.claim.sub',current_setting('test.reviewer'),true);
set local role authenticated;
update public.activities set approval_status='approved' where id=current_setting('test.event')::uuid;
do $$ begin if not exists(select 1 from public.activities where id=current_setting('test.event')::uuid and approval_status='approved') then raise exception 'FAIL: selected reviewer approval'; end if; end $$;
reset role;
select set_config('request.jwt.claim.sub',current_setting('test.owner'),true);
set local role authenticated;
update public.activities set title='Changed', requested_reviewer_id=current_setting('test.other')::uuid where id=current_setting('test.event')::uuid;
do $$ begin if not exists(select 1 from public.activities where id=current_setting('test.event')::uuid and approval_status='pending' and requested_reviewer_id=current_setting('test.other')::uuid) then raise exception 'FAIL: reassignment and re-review'; end if; end $$;
reset role;
select set_config('request.jwt.claim.sub',current_setting('test.reviewer'),true);
set local role authenticated;
do $$ begin begin update public.activities set approval_status='approved' where id=current_setting('test.event')::uuid; raise exception 'FAIL: old reviewer approved'; exception when insufficient_privilege then null; end; end $$;
reset role;
select set_config('request.jwt.claim.sub',current_setting('test.other'),true);
set local role authenticated;
update public.activities set approval_status='rejected' where id=current_setting('test.event')::uuid;
do $$ begin if not exists(select 1 from public.activities where id=current_setting('test.event')::uuid and approval_status='rejected') then raise exception 'FAIL: new reviewer rejection'; end if; end $$;
reset role;
select 'PASS: specific reviewer, invalid/self selection, reassignment, approval and rejection' as result;
rollback;
