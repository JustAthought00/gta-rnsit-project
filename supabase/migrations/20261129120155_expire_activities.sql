-- Existing activities keep a null end until an organizer sets one.
alter table public.activities add column ends_at timestamptz;
create index activities_ends_at_idx on public.activities (ends_at) where ends_at is not null;
create extension if not exists pg_cron with schema pg_catalog;

-- Events and their database-linked registrations, messages, and reviews are removed.
select cron.schedule('remove-ended-activities', '* * * * *',
  $job$delete from public.activities where ends_at is not null and ends_at <= now()$job$);
