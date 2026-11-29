-- Null keeps existing unassigned requests reviewable by any faculty member.
alter table public.activities add column requested_reviewer_id uuid references auth.users(id) on delete restrict;
create index activities_requested_reviewer_pending_idx on public.activities (requested_reviewer_id) where approval_status = 'pending';

create or replace function public.protect_activity_approval() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare actor uuid := auth.uid(); faculty boolean; details_changed boolean;
begin
  if current_user in ('postgres', 'service_role', 'supabase_auth_admin') then return new; end if;
  select exists (select 1 from public.profiles where user_id=actor and role='teacher') into faculty;
  if (tg_op='INSERT' or new.requested_reviewer_id is distinct from old.requested_reviewer_id)
     and new.requested_reviewer_id is not null then
    if new.requested_reviewer_id = new.user_id or not exists (
      select 1 from public.profiles p join public.teachers t on t.user_id=p.user_id
      where p.user_id=new.requested_reviewer_id and p.role='teacher'
    ) then raise exception 'Select another active faculty member from the directory' using errcode='42501'; end if;
  end if;
  if tg_op='INSERT' then
    if actor is null or new.user_id is distinct from actor or
       (new.approval_status <> 'pending' and not (faculty and new.approval_status='approved' and new.requested_reviewer_id is null)) then
      raise exception 'Invalid event approval on creation' using errcode='42501';
    end if;
    return new;
  end if;
  if new.user_id is distinct from old.user_id or new.id is distinct from old.id or new.created_at is distinct from old.created_at then
    raise exception 'Event identity cannot be changed' using errcode='42501';
  end if;
  details_changed := (to_jsonb(new)-'approval_status'-'updated_at') is distinct from (to_jsonb(old)-'approval_status'-'updated_at');
  if actor=old.user_id then
    if new.approval_status is distinct from old.approval_status then raise exception 'Event owners cannot change their own approval status' using errcode='42501'; end if;
    if details_changed and old.approval_status in ('approved','rejected') then new.approval_status:='pending'; end if;
  elsif faculty then
    if (old.requested_reviewer_id is not null and old.requested_reviewer_id is distinct from actor) or details_changed or
       new.approval_status is not distinct from old.approval_status or old.approval_status <> 'pending' or new.approval_status not in ('approved','rejected') then
      raise exception 'Only the requested faculty member may review this pending event' using errcode='42501';
    end if;
  else raise exception 'Not authorized to update this event' using errcode='42501'; end if;
  return new;
end $$;
