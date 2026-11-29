begin;
select set_config('test.a',gen_random_uuid()::text,true),set_config('test.b',gen_random_uuid()::text,true);
insert into auth.users(id,email,raw_user_meta_data)
 select id,id::text||'@example.invalid','{}' from unnest(array[current_setting('test.a')::uuid,current_setting('test.b')::uuid]) id;
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('test.a'),true);
do $$
declare a uuid := auth.uid(); b uuid := current_setting('test.b')::uuid;
begin
  begin
    insert into public.connections(sender_id,receiver_id,status) values(a,b,'accepted');
    raise exception 'Unexpected accepted insert';
  exception when insufficient_privilege then null; end;
  insert into public.connections(sender_id,receiver_id,status) values(a,b,'pending');
  begin
    update public.connections set status='accepted' where sender_id=a and receiver_id=b;
    raise exception 'Unexpected self acceptance';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.messages(sender_id,receiver_id,content) values(a,b,'test');
    raise exception 'Unexpected pending message';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claim.sub',b::text,true);
  begin
    insert into public.messages(sender_id,receiver_id,content) values(b,a,'test');
    raise exception 'Unexpected pending reply';
  exception when insufficient_privilege then null; end;
  update public.connections set status='rejected' where sender_id=a and receiver_id=b;
  update public.connections set status='pending',sender_id=b,receiver_id=a where sender_id=a and receiver_id=b;
  perform set_config('request.jwt.claim.sub',a::text,true);
  update public.connections set status='accepted' where sender_id=b and receiver_id=a;
  insert into public.messages(sender_id,receiver_id,content) values(a,b,'consent test');
  perform set_config('request.jwt.claim.sub',b::text,true);
  insert into public.messages(sender_id,receiver_id,content) values(b,a,'reply');
  begin
    update public.messages set content='changed' where sender_id=a and receiver_id=b;
    raise exception 'Unexpected message edit';
  exception when insufficient_privilege then null; end;
  update public.messages set read=true where sender_id=a and receiver_id=b;
  if not found then raise exception 'Missing read receipt'; end if;
end $$;
reset role;
select 'PASS: request, decline, resend, acceptance, two-way messages and read receipts' as result;
rollback;
