-- The scheduled request uses a separate random token kept in Vault. Only the
-- service role can check it, and the Edge Function never returns its value.
select vault.create_secret(replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''), 'rnsit_activity_cleanup_token')
where not exists (select 1 from vault.secrets where name = 'rnsit_activity_cleanup_token');
create function public.authorize_activity_photo_cleanup(p_token text) returns boolean
language sql security definer set search_path = '' as $$
  select coalesce(length(p_token) = 64 and exists (
    select 1 from vault.decrypted_secrets s
    where s.name = 'rnsit_activity_cleanup_token' and s.decrypted_secret = p_token
  ), false)
$$;
revoke all on function public.authorize_activity_photo_cleanup(text) from public, anon, authenticated;
grant execute on function public.authorize_activity_photo_cleanup(text) to service_role;
