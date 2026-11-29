alter policy "Users can send connection requests" on public.connections
  to authenticated with check (sender_id = (select auth.uid()) and receiver_id <> sender_id and status = 'pending');

create function public.guard_connection_response() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if current_user in ('postgres', 'service_role') then return new; end if;
  if new.id = old.id and new.created_at = old.created_at then
    if old.status = 'pending' and new.status in ('accepted','rejected','declined')
       and old.receiver_id = auth.uid()
       and (new.sender_id,new.receiver_id) = (old.sender_id,old.receiver_id) then
      return new;
    end if;
    if old.status in ('declined','rejected') and new.status = 'pending'
       and new.sender_id = auth.uid() and new.receiver_id <> new.sender_id
       and (new.sender_id,new.receiver_id) in ((old.sender_id,old.receiver_id),(old.receiver_id,old.sender_id)) then
      return new;
    end if;
  end if;
  raise exception 'Invalid connection request transition' using errcode = '42501';
end $$;
revoke all on function public.guard_connection_response() from public, anon, authenticated;
create trigger guard_connection_response before update on public.connections
  for each row execute function public.guard_connection_response();

alter policy "Users can send messages" on public.messages to authenticated with check (
  sender_id = (select auth.uid()) and sender_id <> receiver_id and read is false and exists (
    select 1 from public.connections c where c.status = 'accepted' and
    (c.sender_id,c.receiver_id) in ((messages.sender_id,messages.receiver_id),(messages.receiver_id,messages.sender_id))
  )
);
revoke update on public.messages from public, anon, authenticated;
grant update (read) on public.messages to authenticated;
alter policy "Users can mark messages as read" on public.messages to authenticated
  using (receiver_id = (select auth.uid())) with check (receiver_id = (select auth.uid()) and read is true);
