-- Keep profiles.role for compatibility with existing moderation policies, but
-- make it administrator-managed. RLS still controls which profile can be edited.
-- SECURITY INVOKER is essential: current_user must be the calling database role,
-- not the function owner. JWT/user metadata is never used to grant this bypass.
create or replace function public.protect_profile_authorization()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if current_user in ('postgres', 'service_role', 'supabase_auth_admin') then
    return new;
  end if;

  if TG_OP = 'INSERT' then
    if new.role is distinct from 'student' then
      raise exception 'Account roles are managed by a project administrator'
        using errcode = '42501';
    end if;
  elsif new.role is distinct from old.role
     or new.user_id is distinct from old.user_id then
    raise exception 'Account roles and ownership are managed by a project administrator'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function public.protect_profile_authorization() from public, anon, authenticated;

drop trigger if exists protect_profile_authorization on public.profiles;
create trigger protect_profile_authorization
before insert or update on public.profiles
for each row execute function public.protect_profile_authorization();

comment on function public.protect_profile_authorization() is
  'Prevents API users from changing profile authorization; trusted database administrators and service-role operations may assign roles.';
