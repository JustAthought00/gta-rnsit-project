-- Rollback fixtures; run as a privileged database test user.
begin;
select set_config('test.owner',gen_random_uuid()::text,true), set_config('test.other',gen_random_uuid()::text,true), set_config('test.faculty',gen_random_uuid()::text,true), set_config('test.pending',gen_random_uuid()::text,true), set_config('test.rejected',gen_random_uuid()::text,true), set_config('test.approved',gen_random_uuid()::text,true);
insert into auth.users(id,email,raw_user_meta_data) values
 (current_setting('test.owner')::uuid,current_setting('test.owner')||'@example.invalid','{}'),
 (current_setting('test.other')::uuid,current_setting('test.other')||'@example.invalid','{}'),
 (current_setting('test.faculty')::uuid,current_setting('test.faculty')||'@example.invalid','{}');
update public.profiles set role='teacher' where user_id=current_setting('test.faculty')::uuid;
insert into public.activities(id,user_id,title,category,approval_status) values
 (current_setting('test.pending')::uuid,current_setting('test.owner')::uuid,'Pending test','test','pending'),
 (current_setting('test.rejected')::uuid,current_setting('test.owner')::uuid,'Rejected test','test','rejected'),
 (current_setting('test.approved')::uuid,current_setting('test.owner')::uuid,'Approved test','test','approved');
insert into public.activity_participants(activity_id,user_id) values
 (current_setting('test.pending')::uuid,current_setting('test.other')::uuid),
 (current_setting('test.approved')::uuid,current_setting('test.other')::uuid);
set local role anon;
do $$ begin
 if (select count(*) from public.activities where id in (current_setting('test.pending')::uuid,current_setting('test.rejected')::uuid,current_setting('test.approved')::uuid)) <> 1 then raise exception 'FAIL: anonymous visibility'; end if;
 if (select count(*) from public.activity_participants where activity_id in (current_setting('test.pending')::uuid,current_setting('test.approved')::uuid)) <> 1 then raise exception 'FAIL: anonymous participant visibility'; end if;
end $$;
reset role;
select set_config('request.jwt.claim.sub',current_setting('test.other'),true);
set local role authenticated;
do $$ begin
 if (select count(*) from public.activities where id in (current_setting('test.pending')::uuid,current_setting('test.rejected')::uuid,current_setting('test.approved')::uuid)) <> 1 then raise exception 'FAIL: unrelated student visibility'; end if;
 if (select count(*) from public.activity_participants where activity_id in (current_setting('test.pending')::uuid,current_setting('test.approved')::uuid)) <> 1 then raise exception 'FAIL: student participant visibility'; end if;
end $$;
reset role;
select set_config('request.jwt.claim.sub',current_setting('test.owner'),true);
set local role authenticated;
do $$ begin
 if (select count(*) from public.activities where id in (current_setting('test.pending')::uuid,current_setting('test.rejected')::uuid,current_setting('test.approved')::uuid)) <> 3 then raise exception 'FAIL: owner visibility'; end if;
 if (select count(*) from public.activity_participants where activity_id in (current_setting('test.pending')::uuid,current_setting('test.approved')::uuid)) <> 2 then raise exception 'FAIL: owner participant visibility'; end if;
 update public.activities set title='Owner edited' where id=current_setting('test.pending')::uuid;
 if not found then raise exception 'FAIL: owner cannot edit pending'; end if;
end $$;
reset role;
select set_config('request.jwt.claim.sub',current_setting('test.faculty'),true);
set local role authenticated;
do $$ begin
 if (select count(*) from public.activities where id in (current_setting('test.pending')::uuid,current_setting('test.rejected')::uuid,current_setting('test.approved')::uuid)) <> 3 then raise exception 'FAIL: faculty visibility'; end if;
 if (select count(*) from public.activity_participants where activity_id in (current_setting('test.pending')::uuid,current_setting('test.approved')::uuid)) <> 2 then raise exception 'FAIL: faculty participant visibility'; end if;
 update public.activities set approval_status='approved' where id=current_setting('test.pending')::uuid;
 if not found then raise exception 'FAIL: faculty cannot approve'; end if;
end $$;
reset role;
set local role anon;
do $$ begin if not exists(select 1 from public.activities where id=current_setting('test.pending')::uuid and approval_status='approved') then raise exception 'FAIL: approved event not public'; end if; end $$;
reset role;
select 'PASS: visitor, student, owner, faculty and participant visibility; owner edit and faculty approval' as result;
rollback;
