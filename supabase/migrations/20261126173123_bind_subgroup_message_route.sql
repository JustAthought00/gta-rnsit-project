-- Bind the message audience even if the organizer edits the event while its first post is in flight.
alter table public.activities add unique (id,chat_club_id,requested_reviewer_id);
alter table public.activity_chat_messages add column club_id uuid, add column reviewer_id uuid;
update public.activity_chat_messages m set club_id=a.chat_club_id, reviewer_id=a.requested_reviewer_id
from public.activities a where a.id=m.activity_id;
alter table public.activity_chat_messages
  alter column club_id set not null, alter column reviewer_id set not null,
  add foreign key (activity_id,club_id,reviewer_id) references public.activities(id,chat_club_id,requested_reviewer_id) on delete cascade;
create function club_authority.bind_message_route() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  select a.chat_club_id,a.requested_reviewer_id into new.club_id,new.reviewer_id
    from public.activities a where a.id=new.activity_id;
  return new;
end $$;
revoke all on function club_authority.bind_message_route() from public,anon,authenticated;
create trigger bind_message_route before insert on public.activity_chat_messages
for each row execute function club_authority.bind_message_route();
