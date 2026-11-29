begin;
select set_config('test.owner',gen_random_uuid()::text,true),set_config('test.viewer',gen_random_uuid()::text,true);
insert into auth.users(id,email,raw_user_meta_data) values
 (current_setting('test.owner')::uuid,current_setting('test.owner')||'@example.invalid','{}'),
 (current_setting('test.viewer')::uuid,current_setting('test.viewer')||'@example.invalid','{}');
set local role anon;
do $$ begin
 if not exists(select 1 from public.profiles where user_id=current_setting('test.owner')::uuid and full_name is not null) then raise exception 'FAIL: public profile missing'; end if;
 begin perform email from public.profiles where user_id=current_setting('test.owner')::uuid; raise exception 'FAIL: anonymous email access'; exception when insufficient_privilege then null; end;
 begin perform public.get_profile_email(current_setting('test.owner')::uuid); raise exception 'FAIL: anonymous RPC access'; exception when insufficient_privilege then null; end;
 begin perform * from public.profiles where user_id=current_setting('test.owner')::uuid; raise exception 'FAIL: anonymous star exposes email'; exception when insufficient_privilege then null; end;
end $$;
reset role;
select set_config('request.jwt.claim.sub',current_setting('test.viewer'),true);
set local role authenticated;
do $$ begin
 begin perform email from public.profiles where user_id=current_setting('test.owner')::uuid; raise exception 'FAIL: direct signed-in email access'; exception when insufficient_privilege then null; end;
 if public.get_profile_email(current_setting('test.owner')::uuid) <> current_setting('test.owner')||'@example.invalid' then raise exception 'FAIL: student cannot view email'; end if;
end $$;
reset role;
update public.profiles set role='teacher' where user_id=current_setting('test.viewer')::uuid;
set local role authenticated;
do $$ begin if public.get_profile_email(current_setting('test.owner')::uuid) <> current_setting('test.owner')||'@example.invalid' then raise exception 'FAIL: faculty cannot view email'; end if; end $$;
reset role;
delete from public.profiles where user_id=current_setting('test.viewer')::uuid;
set local role authenticated;
do $$ begin begin perform public.get_profile_email(current_setting('test.owner')::uuid); raise exception 'FAIL: user without profile retrieved email'; exception when insufficient_privilege then null; end; end $$;
reset role;
select 'PASS: public profile access, anonymous email denial and student/faculty email access' as result;
rollback;
