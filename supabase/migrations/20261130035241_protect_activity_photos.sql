-- Activity photos are readable only when the related event is visible, or by
-- their uploader while preparing a new event.
update storage.buckets set public = false where id = 'activity-photos';
drop policy if exists "Anyone can view activity photos" on storage.objects;
create policy "Activity photos follow event visibility"
  on storage.objects for select to anon, authenticated
  using (
    bucket_id = 'activity-photos' and (
      (select auth.uid())::text = (storage.foldername(name))[1]
      or exists (
        select 1 from public.activities a
        where split_part(a.photo_url, '/storage/v1/object/public/activity-photos/', 2) = storage.objects.name
          and a.photo_url like 'https://%/storage/v1/object/public/activity-photos/%'
      )
    )
  );

-- New and replacement photos must belong to the event owner. Existing URLs
-- are preserved on unrelated edits for compatibility with older records.
create function public.validate_activity_photo_owner() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.photo_url is not null
     and (tg_op = 'INSERT' or new.photo_url is distinct from old.photo_url)
     and new.photo_url !~ ('^https://[a-z0-9-]+[.]supabase[.]co/storage/v1/object/public/activity-photos/' || new.user_id::text || '/[^/?#]+$') then
    raise exception 'Activity photo must be uploaded by its organizer' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger validate_activity_photo_owner before insert or update of photo_url on public.activities
for each row execute function public.validate_activity_photo_owner();
