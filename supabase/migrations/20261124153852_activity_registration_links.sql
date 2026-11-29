create function public.valid_event_resources(items jsonb) returns boolean
language sql immutable strict set search_path = '' as $$
  select case when jsonb_typeof(items) <> 'array' then false else not exists (
    select from jsonb_array_elements(items) item
    where jsonb_typeof(item->'label') is distinct from 'string'
       or btrim(item->>'label') = ''
       or jsonb_typeof(item->'url') is distinct from 'string'
       or item->>'url' !~ '^https://[^/[:space:]]+[^[:space:]]*$'
  ) end
$$;

alter table public.activities
  add column registration_url text check (registration_url ~ '^https://[^/[:space:]]+[^[:space:]]*$'),
  add column resource_links jsonb not null default '[]' check (public.valid_event_resources(resource_links));

alter policy "Users can join activities" on public.activity_participants to authenticated
with check (user_id = (select auth.uid()) and exists (
  select from public.activities a where a.id = activity_id and a.approval_status = 'approved'
    and a.registration_url is null and (a.deadline is null or a.deadline > now())
));

create function public.confirm_external_registration(p_activity uuid, p_email text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  attendee uuid;
begin
  perform 1 from public.activities
    where id = p_activity and user_id = auth.uid() and registration_url is not null
      and approval_status = 'approved' for update;
  if not found then raise exception 'Only the organizer of an approved external-registration event can confirm attendees'; end if;
  select id into attendee from auth.users
    where lower(email) = lower(btrim(p_email)) and lower(email) like '%@rnsit.ac.in'
      and email_confirmed_at is not null;
  if attendee is null then raise exception 'No verified RNSIT account matches this email'; end if;
  if not exists (select from public.activity_participants where activity_id=p_activity and user_id=attendee) then
    insert into public.activity_participants(activity_id,user_id) values (p_activity,attendee);
  end if;
end $$;
revoke all on function public.confirm_external_registration(uuid,text) from public, anon;
grant execute on function public.confirm_external_registration(uuid,text) to authenticated;
