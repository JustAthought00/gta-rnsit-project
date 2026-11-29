begin;
select set_config('test.owner',gen_random_uuid()::text,true),set_config('test.other',gen_random_uuid()::text,true),
       set_config('test.event',gen_random_uuid()::text,true),set_config('test.review',gen_random_uuid()::text,true);
insert into auth.users(id,email,raw_user_meta_data) values
 (current_setting('test.owner')::uuid,current_setting('test.owner')||'@example.invalid','{}'),
 (current_setting('test.other')::uuid,current_setting('test.other')||'@example.invalid','{}');
insert into public.activities(id,user_id,title,category,approval_status) values
 (current_setting('test.event')::uuid,current_setting('test.owner')::uuid,'Private event','Other','pending');
insert into public.reviews(id,user_id,target_id,target_type,rating) values
 (current_setting('test.review')::uuid,current_setting('test.owner')::uuid,current_setting('test.event')::uuid,'activity',5);
set local role anon;
do $$begin if exists(select from public.reviews where id=current_setting('test.review')::uuid) then raise exception 'Anonymous visitor saw a pending review'; end if; end$$;
reset role;
select set_config('request.jwt.claim.sub',current_setting('test.other'),true);
set local role authenticated;
do $$begin
 if exists(select from public.reviews where id=current_setting('test.review')::uuid) then raise exception 'Another student saw a pending review'; end if;
 begin insert into public.reviews(user_id,target_id,target_type,rating) values(auth.uid(),current_setting('test.event')::uuid,'activity',4); raise exception 'Student reviewed an unapproved event';
 exception when insufficient_privilege then null; end;
end$$;
reset role;
select set_config('request.jwt.claim.sub',current_setting('test.owner'),true);
set local role authenticated;
do $$begin if not exists(select from public.reviews where id=current_setting('test.review')::uuid) then raise exception 'Owner cannot see own event review'; end if; end$$;
reset role;
select 'PASS event review visibility' as result;
rollback;
