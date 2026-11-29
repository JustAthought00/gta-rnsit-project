-- Deploy only after the compatible frontend has been deployed.
-- Older hosted databases already had these fields. Fresh installs need them
-- before the column-level visibility grant below.
alter table public.profiles add column if not exists github_url text,
  add column if not exists linkedin_url text,
  add column if not exists portfolio_url text;
revoke select on public.profiles from public, anon, authenticated;
revoke select (email) on public.profiles from public, anon, authenticated;
grant select (id, user_id, full_name, department, academic_year, bio, avatar_url,
  created_at, updated_at, github_url, linkedin_url, portfolio_url, banner_url, role)
  on public.profiles to anon, authenticated;

-- The caller must have a protected student or teacher role. Never accept a
-- caller-supplied role or identity; the function reads auth.uid().
create function public.get_profile_email(p_user_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles where user_id=auth.uid() and role in ('student','teacher')) then
    raise exception 'Student or faculty sign-in required' using errcode='42501';
  end if;
  return (select email from public.profiles where user_id=p_user_id);
end $$;
revoke all on function public.get_profile_email(uuid) from public, anon;
grant execute on function public.get_profile_email(uuid) to authenticated;
