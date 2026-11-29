import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';

interface Props {
  clubId: string;
  userId: string;
  exists: boolean;
  moderator: boolean;
  activityId?: string;
  readOnly?: boolean;
}

export default function ClubChat({ clubId, userId, exists, moderator, activityId, readOnly = false }: Props) {
  const cache = useQueryClient();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(0);
  const pageSize = 50;
  const label = activityId ? 'activity chat' : 'club chat';
  const key = ['chat-messages', userId, clubId, activityId];
  const messages = useQuery({
    queryKey: [...key, page],
    enabled: exists && open,
    gcTime: 0,
    refetchInterval: 4000,
    queryFn: async () => {
      const fields = 'id,body,created_at,profiles(full_name)';
      const query = activityId
        ? supabase.from('activity_chat_messages').select(fields).eq('activity_id', activityId)
        : supabase.from('club_chat_messages').select(fields).eq('club_id', clubId);
      const { data, error } = await query
        .order('created_at', { ascending: false }).order('id', { ascending: false }).range(page * pageSize, (page + 1) * pageSize);
      if (error) throw error;
      return { rows: data.slice(0, pageSize).reverse(), older: data.length > pageSize };
    },
  });

  async function create() {
    setBusy(true);
    try {
      const { error } = await supabase.from('club_chats').insert({ club_id: clubId });
      if (error && error.code !== '23505') throw error;
      await cache.invalidateQueries({ queryKey: ['official-clubs', userId] });
      setOpen(true);
    } catch {
      toast.error('Could not create the club chat.');
    } finally {
      setBusy(false);
    }
  }

  async function saveMessage(removeId?: string) {
    setBusy(true);
    try {
      const result = removeId
        ? await supabase.from('club_chat_messages').delete().eq('club_id', clubId).eq('id', removeId).select('id').single()
        : activityId ? await supabase.from('activity_chat_messages').insert({activity_id: activityId, body: draft.trim()})
        : await supabase.from('club_chat_messages').insert({ club_id: clubId, body: draft.trim() });
      if (result.error) throw result.error;
      if (!removeId) {
        setDraft('');
        setPage(0);
      }
      await cache.invalidateQueries({ queryKey: key });
    } catch {
      toast.error(removeId ? 'Could not remove this message.' : 'Could not send your message.');
      await cache.invalidateQueries({ queryKey: ['official-clubs', userId] });
    } finally {
      setBusy(false);
    }
  }

  if (!exists) return moderator && <Button variant="outline" disabled={busy} onClick={create}>Create club chat</Button>;
  return <div className="space-y-3">
    <Button variant="outline" aria-expanded={open} onClick={() => setOpen(!open)}>
      {open ? 'Close' : 'Open'} {label}
    </Button>
    {open && <div className="space-y-3 rounded-md border p-3">
      {messages.isPending && <p>Loading messages…</p>}
      {messages.isError ? <p role="alert">Could not load messages.</p> : <>
        {messages.data?.older && <Button variant="ghost" onClick={() => setPage(page + 1)}>Show older messages</Button>}
        {page > 0 && <Button variant="ghost" onClick={() => setPage(page - 1)}>Show newer messages</Button>}
        {messages.data?.rows.length === 0 && <p>No messages yet.</p>}
        <ol className="max-h-96 overflow-y-auto space-y-3">
          {messages.data?.rows.map(message => <li key={message.id}>
            <div className="flex items-center gap-2">
              <strong>{message.profiles?.full_name || 'Club participant'}</strong>
              <time className="text-xs text-muted-foreground" dateTime={message.created_at}>{new Date(message.created_at).toLocaleString()}</time>
              {moderator && <Button size="sm" variant="ghost" disabled={busy} onClick={() => {
                if (window.confirm('Remove this message from the club chat?')) void saveMessage(message.id);
              }}>Remove</Button>}
            </div>
            <p className="whitespace-pre-wrap break-words">{message.body}</p>
          </li>)}
        </ol>
      </>}
      {readOnly ? <p role="status">This activity chat is closed. Messages are read-only.</p> : <form className="flex items-end gap-2" onSubmit={event => { event.preventDefault(); void saveMessage(); }}>
        <Textarea aria-label={activityId ? "Activity message" : "Club message"} placeholder="Write a message" value={draft} disabled={busy}
          maxLength={2000} onChange={event => setDraft(event.target.value)} />
        <Button disabled={busy || !draft.trim()}>Send</Button>
      </form>}
    </div>}
  </div>;
}
