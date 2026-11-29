-- Enforce moderation even when callers bypass the application.
create function public.protect_activity_approval() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  actor uuid := auth.uid();
  faculty boolean;
  details_changed boolean;
begin
  if current_user in ('postgres', 'service_role', 'supabase_auth_admin') then
    return new;
  end if;
  select exists (select 1 from public.profiles where user_id = actor and role = 'teacher') into faculty;
  if tg_op = 'INSERT' then
    if actor is null or new.user_id is distinct from actor or
       (new.approval_status <> 'pending' and not (faculty and new.approval_status = 'approved')) then
      raise exception 'Invalid event approval on creation' using errcode = '42501';
    end if;
    return new;
  end if;
  if new.user_id is distinct from old.user_id or new.id is distinct from old.id or new.created_at is distinct from old.created_at then
    raise exception 'Event identity cannot be changed' using errcode = '42501';
  end if;
  details_changed := (to_jsonb(new) - 'approval_status' - 'updated_at') is distinct from
                     (to_jsonb(old) - 'approval_status' - 'updated_at');
  if actor = old.user_id then
    if new.approval_status is distinct from old.approval_status then
      raise exception 'Event owners cannot change their own approval status' using errcode = '42501';
    end if;
    if details_changed and old.approval_status in ('approved', 'rejected') then
      new.approval_status := 'pending';
    end if;
  elsif faculty then
    if details_changed or new.approval_status is not distinct from old.approval_status or
       old.approval_status <> 'pending' or new.approval_status not in ('approved', 'rejected') then
      raise exception 'Faculty may only approve or reject another user''s pending event' using errcode = '42501';
    end if;
  else
    raise exception 'Not authorized to update this event' using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function public.protect_activity_approval() from public, anon, authenticated;
create trigger protect_activity_approval before insert or update on public.activities
for each row execute function public.protect_activity_approval();
