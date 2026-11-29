-- Independent events may request an activity chat without choosing a club.
alter table public.activities drop constraint complete_activity_chat_request;
alter table public.activities add constraint complete_activity_chat_request check (
  (chat_name is null and chat_club_id is null) or
  (chat_name is not null and requested_reviewer_id is not null and length(trim(chat_name)) between 1 and 100)
);
alter table public.activities add unique (id,requested_reviewer_id);
alter table public.activity_chat_messages alter column club_id drop not null;
alter table public.activity_chat_messages add constraint activity_chat_reviewer_fkey
  foreign key (activity_id,reviewer_id) references public.activities(id,requested_reviewer_id) on delete cascade;
alter table club_authority.activity_chat_deletions alter column club_id drop not null;

create or replace function club_authority.sync_activity_chat() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.chat_name is null and (tg_op='INSERT' or old.chat_name is null) then return new; end if;
  if tg_op='UPDATE' and old.chat_name is not null and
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
      (new.chat_club_id is null or
        (exists(select from public.club_appointments where club_id=new.chat_club_id and user_id=auth.uid() and position='faculty')
         and club_authority.chat_allowed(new.chat_club_id,true)))
      then 'approved' else 'waiting' end)
    on conflict(activity_id) do nothing;
  end if;
  return new;
end $$;

create or replace function club_authority.manage_activity_chat(target uuid, action text, reason text default null)
returns void language plpgsql security definer set search_path='' as $$
declare
  club uuid;
  current_status text;
  organizer uuid;
  reviewer uuid;
begin
  select a.chat_club_id,a.user_id,a.requested_reviewer_id into club,organizer,reviewer
    from public.activities a
    join public.activity_chat_reviews r on r.activity_id=a.id and r.state='approved'
    where a.id=target and a.approval_status='approved'
    for update of a;
  if auth.uid() is null or not found or not (case when club is null
    then auth.uid() in (organizer,reviewer) else club_authority.chat_allowed(club,true) end) then
    raise exception 'You cannot manage this activity chat' using errcode='42501';
  end if;
  select status into current_status from public.activity_chat_lifecycle where activity_id=target;
  if current_status='deleted' then
    raise exception 'This activity chat has been permanently deleted';
  end if;
  if action='close' then
    if current_status='closed' then raise exception 'This activity chat is already closed'; end if;
    insert into public.activity_chat_lifecycle(activity_id,status) values(target,'closed');
  elsif action='reopen' then
    if current_status is distinct from 'closed' then raise exception 'This activity chat is already open'; end if;
    delete from public.activity_chat_lifecycle where activity_id=target;
  elsif action='delete' then
    if reason is null or length(trim(reason)) not between 1 and 500 then
      raise exception 'Enter a deletion reason of up to 500 characters';
    end if;
    insert into club_authority.activity_chat_deletions(activity_id,club_id,deleted_by,reason)
      values(target,club,auth.uid(),trim(reason));
    insert into public.activity_chat_lifecycle(activity_id,status) values(target,'deleted')
      on conflict(activity_id) do update set status='deleted';
    delete from public.activity_chat_messages where activity_id=target;
  else
    raise exception 'Unknown activity chat action';
  end if;
end $$;
