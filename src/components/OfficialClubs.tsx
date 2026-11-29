import ClubEventReviews from './ClubEventReviews';
import { ClubSubgroups } from './ActivitySubgroups';
import { useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import ClubChat from './ClubChat';
import { toast } from 'sonner';

export default function OfficialClubs({ userId }: { userId?: string }) {
  const cache = useQueryClient();
  const [busy, setBusy] = useState(false);
  const clubs = useQuery({
    queryKey: ['official-clubs', userId],
    refetchInterval: userId ? 10000 : false,
    queryFn: async () => {
      const [list, registration, appointments, chats] = await Promise.all([
        supabase.from('official_clubs').select('*').order('name'),
        userId ? supabase.from('faculty_registry').select('department,is_hod').eq('user_id', userId).maybeSingle() : null,
        userId ? supabase.from('club_appointments').select('club_id,position').eq('user_id', userId) : null,
        userId ? supabase.from('club_chats').select('club_id') : null,
      ]);
      if (list.error) throw list.error;
      if (registration?.error) throw registration.error;
      if (appointments?.error) throw appointments.error;
      if (chats?.error) throw chats.error;
      return { chats: chats?.data ?? [], list: list.data, registration: registration?.data, appointments: appointments?.data ?? [] };
    },
  });

  async function submit(event: FormEvent<HTMLFormElement>, clubId?: string) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    setBusy(true);
    try {
      const result = clubId
        ? await supabase.rpc('set_club_appointment', {
          p_club: clubId, p_email: String(fields.get('email')).trim(),
          p_position: String(fields.get('position')), p_grant: fields.get('operation') === 'assign',
        })
        : await supabase.rpc('create_official_club', { p_name: String(fields.get('name')).trim() });
      if (result.error) throw new Error(result.error.message);
      form.reset();
      await Promise.all(['official-clubs', 'club-tags'].map(key => cache.invalidateQueries({ queryKey: [key] })));
      toast.success(clubId ? 'Club roles saved' : 'Club registered');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not save the change');
    } finally {
      setBusy(false);
    }
  }

  const registration = clubs.data?.registration;
  return <section className="crystal-card p-5 mb-8 space-y-4" aria-label="Official clubs">
    <h2 className="text-xl font-semibold">Official clubs</h2>
    {clubs.isError && <p role="alert">Could not load official clubs.</p>}
    {registration?.is_hod && <form onSubmit={event => submit(event)} className="flex gap-2">
      <Input name="name" required maxLength={100} placeholder="Club name" aria-label="Club name" />
      <Button disabled={busy}>Register club</Button>
    </form>}
    {clubs.data?.list.length === 0 && <p>No official clubs registered yet.</p>}
    {clubs.data?.list.map(club => {
      const hod = registration?.is_hod && registration.department === club.department;
      const mine = clubs.data.appointments.filter(a => a.club_id === club.id);
      const faculty = mine.some(a => a.position === 'faculty') && registration?.department === club.department;
      const head = mine.some(a => a.position === 'head');
      return <div key={club.id} className="border-t pt-3 space-y-2">
        <h3 className="font-medium">{club.name} · {club.department}</h3>
        {userId && head && <ClubEventReviews clubId={club.id} userId={userId} />}
        {userId && mine.length > 0 && <ClubChat key={userId} clubId={club.id} userId={userId}
          exists={clubs.data.chats.some(chat => chat.club_id === club.id)} moderator={faculty || head} />}
        {userId && mine.length > 0 && clubs.data.chats.some(chat => chat.club_id === club.id) &&
          <ClubSubgroups clubId={club.id} userId={userId} moderator={faculty || head} />}
        {(hod || faculty || head) && <form onSubmit={event => submit(event, club.id)} className="flex flex-wrap gap-2">
          <Input className="max-w-xs" name="email" type="email" required placeholder="Account email" aria-label="Account email" />
          <select className="bg-background" name="position" aria-label="Club role">
            {hod && <option value="faculty">Club faculty</option>}
            {(hod || faculty) && <option value="head">Club head</option>}
            {(faculty || head) && <option value="member">Club member</option>}
          </select>
          <select className="bg-background" name="operation" aria-label="Action">
            <option value="assign">Assign</option><option value="remove">Remove</option>
          </select>
          <Button disabled={busy}>Save role</Button>
        </form>}
      </div>;
    })}
  </section>;

}
