-- Public visitors see approved events; authenticated owners and faculty can
-- also see events that need review. Profile roles are protected separately.
drop policy "Anyone can view activities" on public.activities;
create policy "Public can view approved activities" on public.activities
  for select to anon, authenticated using (approval_status = 'approved');
create policy "Owners can view own activities" on public.activities
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Faculty can view activities for review" on public.activities
  for select to authenticated using (
    exists (select 1 from public.profiles p where p.user_id = (select auth.uid()) and p.role = 'teacher')
  );

-- Do not leak participant rows for events the caller cannot see.
drop policy "Anyone can view participants" on public.activity_participants;
create policy "Participants visible with activity" on public.activity_participants
  for select to anon, authenticated using (
    exists (select 1 from public.activities a where a.id = activity_id)
  );
