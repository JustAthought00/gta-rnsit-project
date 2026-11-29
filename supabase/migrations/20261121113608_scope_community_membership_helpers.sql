alter policy "Members and leads can view community memberships" on public.community_members to authenticated;
alter policy "Users can request community membership" on public.community_members to authenticated;
alter policy "Accepted members can read community messages" on public.community_messages to authenticated;
alter policy "Accepted members can post community messages" on public.community_messages to authenticated;

create or replace function public.has_membership_request(p_community_id uuid, p_user_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.community_members m
    where m.community_id = p_community_id
      and m.user_id = p_user_id and m.user_id = (select auth.uid())
      and m.status in ('pending', 'accepted')
  );
$$;
revoke execute on function public.has_membership_request(uuid, uuid) from public, anon;

create or replace function public.is_accepted_member(p_community_id uuid, p_user_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.community_members m
    where m.community_id = p_community_id
      and m.user_id = p_user_id and m.user_id = (select auth.uid())
      and m.status = 'accepted'
  );
$$;
revoke execute on function public.is_accepted_member(uuid, uuid) from public, anon;
