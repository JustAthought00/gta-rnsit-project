-- A lifecycle row survives event review changes, including permanent deletion.
create table public.activity_chat_lifecycle (
  activity_id uuid primary key references public.activities(id) on delete cascade,
  status text not null check (status in ('closed','deleted'))
);
alter table public.activity_chat_lifecycle enable row level security;
revoke all on public.activity_chat_lifecycle from public, anon, authenticated;
grant select on public.activity_chat_lifecycle to authenticated;
create policy read_activity_chat_lifecycle on public.activity_chat_lifecycle for select to authenticated
  using (exists (select from public.activity_chat_reviews r where r.activity_id=activity_chat_lifecycle.activity_id));

-- The audit remains available even if the activity or account is later removed.
create table club_authority.activity_chat_deletions (
  activity_id uuid primary key,
  club_id uuid not null,
  deleted_by uuid not null,
  deleted_at timestamptz not null default now(),
  reason text not null check (length(trim(reason)) between 1 and 500)
);
revoke all on club_authority.activity_chat_deletions from public, anon, authenticated;

create function club_authority.manage_activity_chat(target uuid, action text, reason text default null)
returns void language plpgsql security definer set search_path='' as $$
declare
  club uuid;
  current_status text;
begin
  select a.chat_club_id into club
    from public.activities a
    join public.activity_chat_reviews r on r.activity_id=a.id and r.state='approved'
    where a.id=target and a.approval_status='approved'
    for update of a;
  if auth.uid() is null or club is null or not club_authority.chat_allowed(club,true) then
    raise exception 'Only this club’s leadership can manage its approved activity chat' using errcode='42501';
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

create function public.manage_activity_chat(target uuid, action text, reason text default null)
returns void language sql security invoker set search_path='' as $$
  select club_authority.manage_activity_chat(target,action,reason)
$$;
revoke all on function club_authority.manage_activity_chat(uuid,text,text),
  public.manage_activity_chat(uuid,text,text) from public, anon;
grant execute on function club_authority.manage_activity_chat(uuid,text,text),
  public.manage_activity_chat(uuid,text,text) to authenticated;

-- Lock the event while posting so closing or deleting cannot race a message.
create function club_authority.guard_activity_chat_post() returns trigger
language plpgsql security definer set search_path='' as $$
declare a public.activities;
begin
  select * into a from public.activities where id=new.activity_id for update;
  if auth.uid() is null or new.sender_id is distinct from auth.uid()
     or a.approval_status is distinct from 'approved'
     or not exists(select from public.activity_chat_reviews r where r.activity_id=a.id and r.state='approved')
     or exists(select from public.activity_chat_lifecycle l where l.activity_id=a.id)
     or not (auth.uid() in (a.user_id,a.requested_reviewer_id)
       or club_authority.chat_allowed(a.chat_club_id,true)
       or exists(select from public.activity_participants p where p.activity_id=a.id and p.user_id=auth.uid()))
  then raise exception 'Activity chat is unavailable for posting' using errcode='42501'; end if;
  return new;
end $$;
revoke all on function club_authority.guard_activity_chat_post() from public,anon,authenticated;
create trigger guard_activity_chat_post before insert on public.activity_chat_messages
  for each row execute function club_authority.guard_activity_chat_post();

drop policy read_subgroup_messages on public.activity_chat_messages;
create policy read_subgroup_messages on public.activity_chat_messages for select to authenticated using (
  exists(select from public.activity_chat_reviews r where r.activity_id=activity_chat_messages.activity_id and r.state='approved')
  and not exists(select from public.activity_chat_lifecycle l where l.activity_id=activity_chat_messages.activity_id and l.status='deleted')
);
drop policy write_subgroup_messages on public.activity_chat_messages;
create policy write_subgroup_messages on public.activity_chat_messages for insert to authenticated with check (
  sender_id=auth.uid()
  and exists(select from public.activity_chat_reviews r where r.activity_id=activity_chat_messages.activity_id and r.state='approved')
  and not exists(select from public.activity_chat_lifecycle l where l.activity_id=activity_chat_messages.activity_id)
);
