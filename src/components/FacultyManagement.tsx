import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';

export default function FacultyManagement() {
  const [department, setDepartment] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    supabase.from('faculty_registry').select('department,is_hod').eq('is_hod', true).maybeSingle()
      .then(({ data }) => { if (active) setDepartment(data?.department ?? null); });
    return () => { active = false; };
  }, []);
  if (!department) return null;
  const approve = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true);
    try {
      const { error } = await supabase.rpc('approve_department_faculty', { p_email: email.trim().toLowerCase(), p_full_name: name.trim() });
      if (error) throw error;
      toast.success('Faculty approved. Send their setup invitation below.');
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Approval failed; check whether this email is already approved.'); }
    finally { setBusy(false); }
  };
  const invite = async () => {
    setBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke('faculty-admin', { body: { email: email.trim().toLowerCase() } });
      if (error || data?.error) throw new Error(data?.error || error?.message);
      toast.success(data.message); setEmail(''); setName('');
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Invitation failed; approval was retained and can be retried.'); }
    finally { setBusy(false); }
  };
  return <Card className="mb-6">
    <CardHeader><CardTitle>{department} faculty administration</CardTitle></CardHeader>
    <CardContent>
      <p className="text-sm text-muted-foreground mb-4">Verify the teacher’s identity before approving. You can add faculty only to your department; HoD assignments require a project administrator.</p>
      <form onSubmit={approve} className="space-y-3">
        <Label htmlFor="faculty-name">Full name</Label>
        <Input id="faculty-name" value={name} onChange={e => setName(e.target.value)} required maxLength={200} />
        <Label htmlFor="faculty-email">RNSIT email</Label>
        <Input id="faculty-email" type="email" value={email} onChange={e => setEmail(e.target.value)} required pattern="[^@]+@rnsit\.ac\.in" />
        <div className="flex flex-wrap gap-3">
          <Button disabled={busy} type="submit">Approve faculty</Button>
          <Button disabled={busy || !email.trim()} type="button" variant="outline" onClick={invite}>Send setup invitation</Button>
        </div>
      </form>
    </CardContent>
  </Card>;
}
