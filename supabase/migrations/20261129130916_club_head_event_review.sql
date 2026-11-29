alter table public.activities
  add column approval_club_id uuid references public.official_clubs(id),
  add column requested_club_reviewer_id uuid references auth.users(id) on delete restrict,
  add constraint complete_club_review_request check (
    (approval_club_id is null and requested_club_reviewer_id is null) or
    (approval_club_id is not null and requested_club_reviewer_id is not null
      and requested_reviewer_id is null and chat_name is null)
  );
create index activities_club_reviewer_pending_idx on public.activities(requested_club_reviewer_id)
  where approval_status='pending';

-- A designated, currently appointed head can review only their club's request.
create policy "Club heads can view assigned events" on public.activities for select to authenticated using (
  requested_club_reviewer_id=(select auth.uid()) and
  exists(select from public.club_appointments a join public.profiles p on p.user_id=a.user_id
    where a.club_id=approval_club_id and a.user_id=(select auth.uid()) and a.position='head' and p.role='student')
);
create policy "Club heads can review assigned events" on public.activities for update to authenticated using (
  requested_club_reviewer_id=(select auth.uid()) and
  exists(select from public.club_appointments a join public.profiles p on p.user_id=a.user_id
    where a.club_id=approval_club_id and a.user_id=(select auth.uid()) and a.position='head' and p.role='student')
) with check (
  requested_club_reviewer_id=(select auth.uid()) and
  exists(select from public.club_appointments a join public.profiles p on p.user_id=a.user_id
    where a.club_id=approval_club_id and a.user_id=(select auth.uid()) and a.position='head' and p.role='student')
);

create or replace function public.protect_activity_approval() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare actor uuid := auth.uid(); faculty boolean; details_changed boolean; assigned_head boolean;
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
  if (tg_op='INSERT' or new.requested_club_reviewer_id is distinct from old.requested_club_reviewer_id
      or new.approval_club_id is distinct from old.approval_club_id) and new.requested_club_reviewer_id is not null then
    if new.requested_club_reviewer_id = new.user_id or not exists (
      select from public.club_appointments a join public.profiles p on p.user_id=a.user_id
      where a.user_id=new.requested_club_reviewer_id and a.club_id=new.approval_club_id and a.position='head' and p.role='student'
    ) then raise exception 'Select another appointed head of this club' using errcode='42501'; end if;
  end if;
  if tg_op='INSERT' then
    if actor is null or new.user_id is distinct from actor or
       (new.approval_status <> 'pending' and not (faculty and new.approval_status='approved'
        and new.requested_reviewer_id is null and new.requested_club_reviewer_id is null)) then
      raise exception 'Invalid event approval on creation' using errcode='42501';
    end if;
    return new;
  end if;
  if new.user_id is distinct from old.user_id or new.id is distinct from old.id or new.created_at is distinct from old.created_at then
    raise exception 'Event identity cannot be changed' using errcode='42501';
  end if;
  details_changed := (to_jsonb(new)-'approval_status'-'updated_at') is distinct from (to_jsonb(old)-'approval_status'-'updated_at');
  select exists (select from public.club_appointments a join public.profiles p on p.user_id=a.user_id
    where a.club_id=old.approval_club_id and a.user_id=actor and a.position='head' and p.role='student') into assigned_head;
  if actor=old.user_id then
    if new.approval_status is distinct from old.approval_status then raise exception 'Event owners cannot change their own approval status' using errcode='42501'; end if;
    if details_changed and old.approval_status in ('approved','rejected') then new.approval_status:='pending'; end if;
  elsif faculty or assigned_head then
    if (old.requested_reviewer_id is not null and old.requested_reviewer_id is distinct from actor)
       or (old.requested_club_reviewer_id is not null and (old.requested_club_reviewer_id is distinct from actor or not assigned_head))
       or (old.requested_club_reviewer_id is null and not faculty) or details_changed
       or new.approval_status is not distinct from old.approval_status or old.approval_status <> 'pending'
       or new.approval_status not in ('approved','rejected') then
      raise exception 'Only the assigned reviewer may review this pending event' using errcode='42501';
    end if;
  else raise exception 'Not authorized to update this event' using errcode='42501'; end if;
  return new;
end $$;
