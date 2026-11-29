alter table public.activities
  add column chat_club_id uuid references public.club_chats(club_id),
  add column chat_name text,
  add constraint complete_activity_chat_request check (
    (chat_name is null and chat_club_id is null) or
    (chat_name is not null and chat_club_id is not null and requested_reviewer_id is not null
      and length(trim(chat_name)) between 1 and 100)
  );

-- Expose only the directory metadata needed to request an existing parent chat.
create function club_authority.chat_directory() returns table(id uuid,name text,department text)
language sql stable security definer set search_path='' as $$
  select c.id,c.name,c.department from public.official_clubs c join public.club_chats t on t.club_id=c.id
  where auth.uid() is not null order by c.name,c.department
$$;
create function public.activity_chat_clubs() returns table(id uuid,name text,department text)
language sql stable security invoker set search_path='' as $$ select * from club_authority.chat_directory() $$;

create table public.activity_chat_reviews (
  activity_id uuid primary key references public.activities(id) on delete cascade,
  state text not null check(state in ('waiting','approved','rejected'))
);
alter table public.activity_chat_reviews enable row level security;
revoke all on public.activity_chat_reviews from public,anon,authenticated;
grant select on public.activity_chat_reviews to authenticated;

create function club_authority.sync_activity_chat() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.chat_name is null and (tg_op='INSERT' or old.chat_name is null) then return new; end if;
  if tg_op='UPDATE' and old.chat_club_id is not null and
     (old.chat_club_id is distinct from new.chat_club_id or old.requested_reviewer_id is distinct from new.requested_reviewer_id)
  then
    if exists(select from public.activity_chat_messages where activity_id=new.id) then
      raise exception 'This chat has messages. Keep its club and reviewer or create a new event.';
    end if;
  end if;
  if new.chat_name is null or new.approval_status <> 'approved' then
    delete from public.activity_chat_reviews where activity_id=new.id;
  elsif tg_op='INSERT' or old.approval_status is distinct from new.approval_status then
    insert into public.activity_chat_reviews(activity_id,state)
    values(new.id,case when auth.uid()=new.requested_reviewer_id and
      exists(select from public.club_appointments where club_id=new.chat_club_id and user_id=auth.uid() and position='faculty')
      and club_authority.chat_allowed(new.chat_club_id,true) then 'approved' else 'waiting' end)
    on conflict(activity_id) do nothing;
  end if;
  return new;
end $$;

create function club_authority.decide_affiliation(target uuid,approve boolean) returns void
language plpgsql security definer set search_path='' as $$
declare c uuid;
begin
  select chat_club_id into c from public.activities where id=target and approval_status='approved' for update;
  if auth.uid() is null or c is null or not club_authority.chat_allowed(c,true)
    then raise exception 'Club leadership required' using errcode='42501'; end if;
  update public.activity_chat_reviews set state=case when approve then 'approved' else 'rejected' end
    where activity_id=target and state='waiting';
  if not found then raise exception 'This request is no longer awaiting confirmation'; end if;
end $$;
create function public.decide_activity_affiliation(target uuid,approve boolean) returns void
language sql security invoker set search_path='' as $$select club_authority.decide_affiliation(target,approve)$$;

create policy read_chat_review on public.activity_chat_reviews for select to authenticated using (
  exists(select from public.activities a where a.id=activity_id and a.approval_status='approved' and
    (auth.uid() in (a.user_id,a.requested_reviewer_id) or club_authority.chat_allowed(a.chat_club_id,true)
     or (state='approved' and exists(select from public.activity_participants p where p.activity_id=a.id and p.user_id=auth.uid()))))
);
create table public.activity_chat_messages (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references public.activities(id) on delete cascade,
  sender_id uuid not null default auth.uid() references public.profiles(user_id) on delete cascade,
  body text not null check(body ~ '[^[:space:]]' and length(body)<=2000),
  created_at timestamptz not null default now()
);
create index activity_chat_timeline on public.activity_chat_messages(activity_id,created_at desc,id desc);
create index activity_chat_sender on public.activity_chat_messages(sender_id);
create index activities_chat_club on public.activities(chat_club_id) where chat_club_id is not null;
alter table public.activity_chat_messages enable row level security;
revoke all on public.activity_chat_messages from public,anon,authenticated;
grant select,insert(activity_id,body) on public.activity_chat_messages to authenticated;
create policy read_subgroup_messages on public.activity_chat_messages for select to authenticated using (
  exists(select from public.activity_chat_reviews r where r.activity_id=activity_chat_messages.activity_id and r.state='approved')
);
create policy write_subgroup_messages on public.activity_chat_messages for insert to authenticated with check (
  sender_id=auth.uid() and exists(select from public.activity_chat_reviews r where r.activity_id=activity_chat_messages.activity_id and r.state='approved')
);
create trigger sync_activity_chat after insert or update on public.activities for each row
  execute function club_authority.sync_activity_chat();

revoke all on function club_authority.sync_activity_chat() from public,anon,authenticated;
revoke all on function club_authority.chat_directory(),public.activity_chat_clubs(),club_authority.decide_affiliation(uuid,boolean),public.decide_activity_affiliation(uuid,boolean) from public,anon;
grant execute on function club_authority.chat_directory(),public.activity_chat_clubs(),club_authority.decide_affiliation(uuid,boolean),public.decide_activity_affiliation(uuid,boolean) to authenticated;
