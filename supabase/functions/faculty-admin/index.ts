import { createClient } from 'npm:@supabase/supabase-js@2.86.0';
const cors = {'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS'};
Deno.serve(async req => {
 const reply = (body: unknown,status=200) => new Response(JSON.stringify(body),{status,headers:{...cors,'Content-Type':'application/json'}});
 if(req.method==='OPTIONS') return new Response('ok',{headers:cors});
 if(req.method!=='POST') return reply({error:'Method not allowed'},405);
 const admin=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}});
 try {
  const jwt=req.headers.get('Authorization')?.replace(/^Bearer /,'') || '';
  const {data:{user},error}=await admin.auth.getUser(jwt);
  if(error||!user) return reply({error:'Sign in required'},401);
  const {data:hod}=await admin.from('faculty_registry').select('*').eq('user_id',user.id).eq('is_hod',true).maybeSingle();
  if(!hod || user.email?.toLowerCase()!==hod.email) return reply({error:'HoD access required'},403);
  const {email:input}=await req.json(); const email=String(input||'').trim().toLowerCase();
  const {data:record}=await admin.from('faculty_registry').select('*').eq('email',email).eq('department',hod.department).eq('approved_by',user.id).eq('is_hod',false).maybeSingle();
  if(!record) return reply({error:'Approve this faculty member first'},403);
  if(record.user_id) return reply({message:'Account already linked'});
  const {data:invited,error:inviteError}=await admin.auth.admin.inviteUserByEmail(email,{data:{full_name:record.full_name,department:record.department}});
  if(inviteError||!invited.user) return reply({error:inviteError?.message||'Invitation failed'},400);
  const {error:linkError}=await admin.rpc('activate_faculty',{p_email:email,p_user_id:invited.user.id});
  if(linkError) return reply({error:'Account created but activation needs administrator repair'},500);
  return reply({message:'Invitation sent and faculty account linked'});
 } catch { return reply({error:'Unable to process faculty request'},500); }
});
