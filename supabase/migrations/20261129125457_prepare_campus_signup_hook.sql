-- Enable this function as the Before User Created hook in Auth configuration.
-- Creating the function does not enable the hook in a hosted project.
create function public.restrict_campus_signup(event jsonb) returns jsonb
language sql immutable set search_path='' as $$
  select case when coalesce(lower(event->'user'->>'email'),'') ~ '^[^@[:space:]]+@rnsit[.]ac[.]in$'
    then '{}'::jsonb
    else jsonb_build_object('error',jsonb_build_object(
      'http_code',403,'message','Please use your RNSIT email address (@rnsit.ac.in).'))
  end
$$;
revoke all on function public.restrict_campus_signup(jsonb) from public,anon,authenticated;
grant execute on function public.restrict_campus_signup(jsonb) to supabase_auth_admin;
