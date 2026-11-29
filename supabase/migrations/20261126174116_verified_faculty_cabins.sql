alter table public.teachers
  add column cabin_block text check (length(cabin_block) <= 100),
  add column cabin_floor text check (length(cabin_floor) <= 100),
  add column cabin_room text check (length(cabin_room) <= 100);

-- Publish only linked identities. Registry administration and pending invitations remain private.
create schema faculty_directory;
revoke all on schema faculty_directory from public;
grant usage on schema faculty_directory to anon, authenticated;
create function faculty_directory.linked_faculty()
returns table(user_id uuid, email text, department text)
language sql stable security definer set search_path='' as $$
  select f.user_id, f.email, f.department from public.faculty_registry f
  join public.profiles p on p.user_id=f.user_id and p.role='teacher'
$$;
revoke all on function faculty_directory.linked_faculty() from public;
grant execute on function faculty_directory.linked_faculty() to anon, authenticated;

create view public.verified_faculty with (security_invoker=true) as
select f.user_id, p.full_name, f.email, f.department, p.avatar_url,
       t.designation, t.experience, t.expertise, t.cabin_location,
       t.cabin_block, t.cabin_floor, t.cabin_room,
       array(select c.name from public.club_appointments a join public.official_clubs c on c.id=a.club_id
             where a.user_id=f.user_id and a.position='faculty' and c.department=f.department order by c.name) as clubs
from faculty_directory.linked_faculty() f
join public.profiles p on p.user_id=f.user_id
left join public.teachers t on t.user_id=f.user_id;
revoke all on public.verified_faculty from public,anon,authenticated;
grant select on public.verified_faculty to anon,authenticated;

create policy "Directory writes require a linked faculty account" on public.teachers as restrictive
for all to authenticated
using (true)
with check (user_id=(select auth.uid()) and exists (
  select from public.faculty_registry f join public.profiles p on p.user_id=f.user_id
  where f.user_id=(select auth.uid()) and p.role='teacher'
));
