create schema club_authority;
revoke all on schema club_authority from public, anon, authenticated;
grant usage on schema club_authority to authenticated;

alter function public.create_official_club(text) set schema club_authority;
alter function public.set_club_appointment(uuid,text,text,boolean) set schema club_authority;

create function public.create_official_club(p_name text) returns uuid
language sql security invoker set search_path='' as $$
  select club_authority.create_official_club(p_name)
$$;
create function public.set_club_appointment(p_club uuid,p_email text,p_position text,p_grant boolean) returns void
language sql security invoker set search_path='' as $$
  select club_authority.set_club_appointment(p_club,p_email,p_position,p_grant)
$$;
revoke all on function public.create_official_club(text), public.set_club_appointment(uuid,text,text,boolean) from public, anon;
grant execute on function public.create_official_club(text), public.set_club_appointment(uuid,text,text,boolean) to authenticated;
