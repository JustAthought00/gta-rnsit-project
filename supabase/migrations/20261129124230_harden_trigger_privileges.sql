-- Trigger functions execute through their triggers and do not need API grants.
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as signature
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.prosecdef
      and p.prorettype in ('pg_catalog.trigger'::regtype,'pg_catalog.event_trigger'::regtype)
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.signature);
  end loop;
  if to_regprocedure('public.match_peers(uuid,integer)') is not null then
    alter function public.match_peers(uuid,integer) set search_path=public,pg_temp;
  end if;
end $$;
