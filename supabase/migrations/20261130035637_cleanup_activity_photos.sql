-- Retain deleted or replaced object paths until Storage confirms deletion.
create schema if not exists activity_photo_cleanup;
revoke all on schema activity_photo_cleanup from public, anon, authenticated;
create table activity_photo_cleanup.queue (
  path text primary key,
  queued_at timestamptz not null default now()
);

create function activity_photo_cleanup.photo_path(photo_url text) returns text
language sql immutable set search_path = '' as $$
  select nullif(split_part(photo_url, '/storage/v1/object/public/activity-photos/', 2), '')
$$;

-- Serialize new references and queue entries for the same path. A queued photo
-- cannot be reused while a worker is deleting it through the Storage API.
create or replace function public.validate_activity_photo_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_path text;
begin
  if new.photo_url is not null and (tg_op = 'INSERT' or new.photo_url is distinct from old.photo_url) then
    if new.photo_url !~ ('^https://[a-z0-9-]+[.]supabase[.]co/storage/v1/object/public/activity-photos/' || new.user_id::text || '/[^/?#]+$') then
      raise exception 'Activity photo must be uploaded by its organizer' using errcode = '23514';
    end if;
    v_path := activity_photo_cleanup.photo_path(new.photo_url);
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_path, 0));
    if exists (select 1 from activity_photo_cleanup.queue q where q.path = v_path)
       or not exists (select 1 from storage.objects o where o.bucket_id = 'activity-photos' and o.name = v_path) then
      raise exception 'Photo is unavailable. Please upload it again.' using errcode = '23514';
    end if;
  end if;
  return new;
end $$;

create function activity_photo_cleanup.enqueue_old_photo() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_path text;
begin
  if old.photo_url is not null and (tg_op = 'DELETE' or old.photo_url is distinct from new.photo_url) then
    v_path := activity_photo_cleanup.photo_path(old.photo_url);
    if v_path is not null and v_path like old.user_id::text || '/%' then
      perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_path, 0));
      insert into activity_photo_cleanup.queue(path) values(v_path) on conflict do nothing;
    end if;
  end if;
  return null;
end $$;
create trigger enqueue_activity_photo after delete or update of photo_url on public.activities
for each row execute function activity_photo_cleanup.enqueue_old_photo();

-- These RPCs are called only with the Edge Function's server credential.
create function public.pending_activity_photo_cleanup() returns table(path text)
language sql security definer set search_path = '' as $$
  select q.path from activity_photo_cleanup.queue q
  where not exists (select 1 from public.activities a where activity_photo_cleanup.photo_path(a.photo_url) = q.path)
  order by q.queued_at limit 100
$$;
create function public.complete_activity_photo_cleanup(p_path text) returns void
language sql security definer set search_path = '' as $$
  delete from activity_photo_cleanup.queue q where q.path = p_path
$$;
revoke all on function public.pending_activity_photo_cleanup() from public, anon, authenticated;
revoke all on function public.complete_activity_photo_cleanup(text) from public, anon, authenticated;
grant execute on function public.pending_activity_photo_cleanup() to service_role;
grant execute on function public.complete_activity_photo_cleanup(text) to service_role;
revoke all on function public.validate_activity_photo_owner() from public, anon, authenticated;

