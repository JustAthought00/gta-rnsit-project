create function club_authority.chat_allowed(target uuid, moderation boolean) returns boolean
language sql stable security invoker set search_path='' as $$
  select exists (
    select from public.club_appointments a
    join public.official_clubs c on c.id=a.club_id
    left join public.faculty_registry f on f.user_id=a.user_id and f.department=c.department
    join public.profiles p on p.user_id=a.user_id
    where a.club_id=target and a.user_id=(select auth.uid()) and
      ((a.position='faculty' and f.user_id is not null) or
       (p.role='student' and (a.position='head' or (a.position='member' and not moderation))))
  )
$$;
revoke all on function club_authority.chat_allowed(uuid,boolean) from public,anon;
grant execute on function club_authority.chat_allowed(uuid,boolean) to authenticated;

create table public.club_chats (
  club_id uuid primary key references public.official_clubs(id) on delete cascade
);
create table public.club_chat_messages (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.club_chats(club_id) on delete cascade,
  sender_id uuid not null default auth.uid() references public.profiles(user_id) on delete cascade,
  body text not null check (body ~ '[^[:space:]]' and length(body)<=2000),
  created_at timestamptz not null default now()
);
create index club_chat_timeline on public.club_chat_messages(club_id,created_at desc,id desc);
create index club_chat_sender on public.club_chat_messages(sender_id);
alter table public.club_chats enable row level security;
alter table public.club_chat_messages enable row level security;
revoke all on public.club_chats,public.club_chat_messages from public,anon,authenticated;
grant select,insert(club_id) on public.club_chats to authenticated;
grant select,insert(club_id,body),delete on public.club_chat_messages to authenticated;
create policy read_chat on public.club_chats for select to authenticated using (club_authority.chat_allowed(club_id,false));
create policy create_chat on public.club_chats for insert to authenticated with check (club_authority.chat_allowed(club_id,true));
create policy read_messages on public.club_chat_messages for select to authenticated using (club_authority.chat_allowed(club_id,false));
create policy post_message on public.club_chat_messages for insert to authenticated with check (sender_id=(select auth.uid()) and club_authority.chat_allowed(club_id,false));
create policy moderate_message on public.club_chat_messages for delete to authenticated using (club_authority.chat_allowed(club_id,true));
