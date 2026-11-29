-- A review of an activity is visible only when the activity is visible.
drop policy "Anyone can view reviews" on public.reviews;
create policy "Reviews visible with their target" on public.reviews
  for select to anon, authenticated using (
    target_type <> 'activity' or exists (select from public.activities a where a.id=reviews.target_id)
  );

-- Do not allow a caller to add or move a review to an unapproved activity.
drop policy "Users can create reviews" on public.reviews;
create policy "Users can create reviews" on public.reviews for insert to authenticated
  with check (user_id=(select auth.uid()) and
    (target_type <> 'activity' or exists (select from public.activities a where a.id=reviews.target_id and a.approval_status='approved')));
drop policy "Users can update own reviews" on public.reviews;
create policy "Users can update own reviews" on public.reviews for update to authenticated
  using (user_id=(select auth.uid()))
  with check (user_id=(select auth.uid()) and
    (target_type <> 'activity' or exists (select from public.activities a where a.id=reviews.target_id and a.approval_status='approved')));
