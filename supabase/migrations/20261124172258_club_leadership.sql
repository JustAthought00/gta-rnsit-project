create table public.official_clubs (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 100),
  department text not null
);
create unique index official_clubs_department_name on public.official_clubs (department, lower(name));

create table public.club_appointments (
  club_id uuid not null references public.official_clubs on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  position text not null check (position in ('faculty','head','member')),
  primary key (club_id, user_id, position)
);
create index club_appointments_by_user on public.club_appointments(user_id);
alter table public.official_clubs enable row level security;
alter table public.club_appointments enable row level security;
revoke all on public.official_clubs, public.club_appointments from public, anon, authenticated;
grant select on public.official_clubs, public.club_appointments to anon, authenticated;
create policy "Read official clubs" on public.official_clubs for select using (true);
create policy "Read club badges" on public.club_appointments for select using (true);

create function public.create_official_club(p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare dept text; club uuid;
begin
  select department into dept from public.faculty_registry where user_id=auth.uid() and is_hod;
  if dept is null then raise exception 'Only a department HoD can register a club' using errcode='42501'; end if;
  insert into public.official_clubs(name,department) values(trim(p_name),dept) returning id into club;
  return club;
end $$;

create function public.set_club_appointment(p_club uuid, p_email text, p_position text, p_grant boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  dept text;
  actor uuid := auth.uid();
  target uuid;
  hod boolean;
  faculty boolean;
  head boolean;
begin
  select department into strict dept from public.official_clubs where id=p_club for update;
  select exists(select from public.faculty_registry where user_id=actor and department=dept and is_hod) into hod;
  select exists(select from public.club_appointments a join public.faculty_registry f using(user_id)
    where a.club_id=p_club and a.user_id=actor and a.position='faculty' and f.department=dept) into faculty;
  select exists(select from public.club_appointments a join public.profiles p using(user_id)
    where a.club_id=p_club and a.user_id=actor and a.position='head' and p.role='student') into head;
  if actor is null or p_grant is null or not coalesce(case p_position
    when 'faculty' then hod when 'head' then hod or faculty when 'member' then faculty or head else false end,false)
  then raise exception 'You cannot manage this role for this club' using errcode='42501'; end if;

  select id into target from auth.users where lower(email)=lower(trim(p_email)) and email_confirmed_at is not null;
  if target is null then raise exception 'No confirmed account with that email'; end if;
  if p_grant then
    if p_position='faculty' then
      if not exists(select from public.faculty_registry where user_id=target and department=dept)
      then raise exception 'Choose registered faculty from the club department'; end if;
    elsif not exists(select from public.profiles where user_id=target and role='student')
    then raise exception 'Choose a student for this role'; end if;
    insert into public.club_appointments values(p_club,target,p_position) on conflict do nothing;
  else
    delete from public.club_appointments where club_id=p_club and user_id=target and position=p_position;
  end if;
end $$;

revoke all on function public.create_official_club(text), public.set_club_appointment(uuid,text,text,boolean) from public,anon;
grant execute on function public.create_official_club(text), public.set_club_appointment(uuid,text,text,boolean) to authenticated;
