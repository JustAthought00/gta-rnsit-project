import { createClient } from 'npm:@supabase/supabase-js@2.86.0';

Deno.serve(async (request: Request) => {
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const token = request.headers.get('x-cleanup-token') || '';
  if (!token) return new Response('Unauthorized', { status: 401 });

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  const { data: authorized, error: authError } = await admin.rpc('authorize_activity_photo_cleanup', { p_token: token });
  if (authError || !authorized) return new Response('Unauthorized', { status: 401 });

  const { data: queued, error: queueError } = await admin.rpc('pending_activity_photo_cleanup');
  if (queueError) return new Response('Unable to read cleanup queue', { status: 500 });

  let failures = 0;
  for (const item of queued ?? []) {
    const { error: removeError } = await admin.storage.from('activity-photos').remove([item.path]);
    if (removeError) {
      failures++;
      continue;
    }
    const { error: completeError } = await admin.rpc('complete_activity_photo_cleanup', { p_path: item.path });
    if (completeError) failures++;
  }
  return Response.json({ processed: queued?.length ?? 0, failures }, { status: failures ? 500 : 200 });
});
