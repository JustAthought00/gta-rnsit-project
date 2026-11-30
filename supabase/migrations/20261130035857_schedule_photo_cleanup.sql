-- Before this migration, store this project's Edge Function URL in Vault as
-- rnsit_activity_cleanup_url. Each environment uses its own value.
create extension if not exists pg_net;
do $$
begin
  if not exists (select 1 from vault.secrets where name = 'rnsit_activity_cleanup_url') then
    raise exception 'Configure rnsit_activity_cleanup_url in Vault before scheduling photo cleanup';
  end if;
end $$;
select cron.schedule('cleanup-activity-photos', '* * * * *', $job$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'rnsit_activity_cleanup_url'),
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cleanup-token', (select decrypted_secret from vault.decrypted_secrets where name = 'rnsit_activity_cleanup_token')
    ),
    body := '{}'::jsonb
  )
$job$);
