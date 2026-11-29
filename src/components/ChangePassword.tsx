import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { PasswordInput } from '@/components/ui/password-input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
export default function ChangePassword() {
 const [password,setPassword]=useState(''); const [confirmation,setConfirmation]=useState(''); const [busy,setBusy]=useState(false);
 const save=async()=>{
  if(password.length<12 || password!==confirmation){toast.error('Use at least 12 characters and matching passwords.');return;}
  setBusy(true);
  try { const {error}=await supabase.auth.updateUser({password}); if(error)throw error;
   setPassword('');setConfirmation('');toast.success('Password changed. Use your new password the next time you sign in.');
  } catch(error){toast.error(error instanceof Error ? error.message : 'Password change failed');}finally{setBusy(false);}
 };
 return <section className="space-y-3 pt-4 border-t border-border" aria-labelledby="password-heading">
  <h3 id="password-heading" className="font-medium">Change password</h3>
  <p className="text-sm text-muted-foreground">If you received an initial shared password, replace it with your own.</p>
  <Label htmlFor="new-account-password">New password</Label>
  <PasswordInput id="new-account-password" fieldLabel="new password" autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} />
  <Label htmlFor="confirm-account-password">Confirm new password</Label>
  <PasswordInput id="confirm-account-password" fieldLabel="password confirmation" autoComplete="new-password" value={confirmation} onChange={e=>setConfirmation(e.target.value)} />
  <Button type="button" disabled={busy || !password || !confirmation} onClick={save}>{busy?'Updating…':'Change password'}</Button>
 </section>;
}
