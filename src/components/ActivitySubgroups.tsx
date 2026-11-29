import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';
import ClubChat from './ClubChat';
import { Button } from './ui/button';

export function ActivitySubgroup({activity, userId, joined}: {
  activity: Tables<'activities'>; userId?: string; joined: boolean;
}) {
  const cache = useQueryClient();
  const club = useQuery({
    queryKey: ['subgroup-club', activity.chat_club_id],
    enabled: !!activity.chat_club_id,
    queryFn: async () => {
      const {data,error} = await supabase.from('official_clubs').select('name,department').eq('id',activity.chat_club_id!).single();
      if (error) throw error;
      return data;
    },
  });
  const review = useQuery({
    queryKey: ['subgroup-review', activity.id, userId, joined, activity.approval_status],
    enabled: !!userId, refetchInterval: 4000, gcTime: 0,
    queryFn: async () => {
      const [review, lifecycle] = await Promise.all([
        supabase.from('activity_chat_reviews').select('state').eq('activity_id',activity.id).maybeSingle(),
        supabase.from('activity_chat_lifecycle').select('status').eq('activity_id',activity.id).maybeSingle(),
      ]);
      if (review.error) throw review.error;
      if (lifecycle.error) throw lifecycle.error;
      return {state: review.data?.state, status: lifecycle.data?.status};

    },
  });
  const management = useMutation({
    mutationFn: async ({action,reason}: {action:'close'|'reopen'|'delete';reason?:string}) => {
      const {error} = await supabase.rpc('manage_activity_chat',{target:activity.id,action,reason});
      if (error) throw error;
    },
    onError: error => toast.error(error.message || 'Could not update the chat.'),
    onSuccess: () => toast.success('Activity chat updated.'),
    onSettled: async () => {
      await Promise.all([
        cache.invalidateQueries({queryKey:['subgroup-review',activity.id]}),
        cache.invalidateQueries({queryKey:['chat-messages']}),
      ]);
    },
  });
  function deleteChat() {
    const reason = window.prompt('Why are you deleting this activity chat?');
    if (reason === null) return;
    if (!reason.trim() || reason.trim().length > 500) {
      toast.error('Enter a reason of up to 500 characters.');
      return;
    }
    if (window.confirm('Permanently delete this activity chat and all its messages?')) {
      management.mutate({action:'delete',reason:reason.trim()});
    }
  }
  const state = review.data?.state;
  const status = review.data?.status;
  return <section className="space-y-2 rounded-md border p-3">
    <h3 className="font-semibold">Activity chat · {activity.chat_name}</h3>
    {club.data && <p>Requested club · {club.data.name} · {club.data.department}</p>}
    {!activity.chat_club_id && <p>Independent event</p>}
    {review.isError && <p role="alert">Could not check chat access.</p>}
    {activity.approval_status === 'pending' && <p>Awaiting professor review.</p>}
    {state === 'waiting' && <p>Awaiting confirmation from club leadership.</p>}
    {state === 'rejected' && <p>The club declined this affiliation.</p>}
    {state === 'approved' && status === 'deleted' && <p>This activity chat was deleted by club leadership.</p>}
    {state === 'approved' && !activity.chat_club_id && status !== 'deleted' && userId && [activity.user_id,activity.requested_reviewer_id].includes(userId) &&
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" disabled={management.isPending} onClick={() => management.mutate({action:status === 'closed' ? 'reopen' : 'close'})}>
          {status === 'closed' ? 'Reopen chat' : 'Close chat'}
        </Button>
        <Button size="sm" variant="destructive" disabled={management.isPending} onClick={deleteChat}>Delete chat</Button>
      </div>}
    {state === 'approved' && status !== 'deleted' && userId && <ClubChat clubId={activity.chat_club_id ?? ''} activityId={activity.id} userId={userId} moderator={false} readOnly={status === 'closed'} exists />}
  </section>;
}

export function ClubSubgroups({clubId,userId,moderator}: {clubId:string;userId:string;moderator:boolean}) {
  const cache = useQueryClient();
  const key = ['club-subgroups',clubId,userId];
  const reviews = useQuery({
    queryKey: key, refetchInterval: 10000,
    queryFn: async () => {
      const {data,error} = await supabase.from('activity_chat_reviews')
        .select('state,activities!inner(id,title,chat_name,chat_club_id)').eq('activities.chat_club_id',clubId)
        .in('state',['waiting','approved']);
      if (error) throw error;
      const ids = data.map(({activities}) => activities.id);
      if (!ids.length) return [];
      const lifecycle = await supabase.from('activity_chat_lifecycle').select('activity_id,status').in('activity_id',ids);
      if (lifecycle.error) throw lifecycle.error;
      return data.map(item => ({...item, status: lifecycle.data.find(row => row.activity_id === item.activities.id)?.status}));
    },
  });
  const decision = useMutation({
    mutationFn: async ({id,approve}: {id:string;approve:boolean}) => {
      const {error} = await supabase.rpc('decide_activity_affiliation',{target:id,approve});
      if (error) throw error;
    },
    onError: () => toast.error('Could not save the club decision. Refresh and try again.'),
    onSettled: () => cache.invalidateQueries({queryKey:key}),
  });
  const management = useMutation({
    mutationFn: async ({id,action,reason}: {id:string;action:'close' | 'reopen' | 'delete';reason?:string}) => {
      const {error} = await supabase.rpc('manage_activity_chat',{target:id,action,reason});
      if (error) throw error;
    },
    onError: error => toast.error(error.message || 'Could not update the chat.'),
    onSuccess: () => toast.success('Activity chat updated.'),
    onSettled: async () => {
      await Promise.all([
        cache.invalidateQueries({queryKey:key}),
        cache.invalidateQueries({queryKey:['subgroup-review']}),
        cache.invalidateQueries({queryKey:['chat-messages']}),
      ]);
    },
  });
  function deleteChat(id: string) {
    const reason = window.prompt('Why are you deleting this activity chat?');
    if (reason === null) return;
    if (!reason.trim() || reason.trim().length > 500) {
      toast.error('Enter a reason of up to 500 characters.');
      return;
    }
    if (window.confirm('Permanently delete this activity chat and all its messages?')) {
      management.mutate({id,action:'delete',reason:reason.trim()});
    }
  }
  if (reviews.isError) return <p role="alert">Could not load activity subgroups.</p>;
  return <div className="space-y-2">{reviews.data?.map(({state,status,activities:a}) => <div key={a.id} className="border-l pl-3">
    <Link className="text-primary underline" to={'/activity/'+a.id}>{a.chat_name} · {a.title}</Link>
    {state === 'waiting' && <p>Awaiting club confirmation</p>}
    {state === 'approved' && status === 'closed' && <p>Closed · read-only</p>}
    {state === 'approved' && status === 'deleted' && <p>Deleted</p>}
    {state === 'approved' && moderator && status !== 'deleted' && <div className="flex flex-wrap gap-2">
      <Button size="sm" variant="outline" disabled={management.isPending} onClick={() => management.mutate({id:a.id,action:status === 'closed' ? 'reopen' : 'close'})}>
        {status === 'closed' ? 'Reopen chat' : 'Close chat'}
      </Button>
      <Button size="sm" variant="destructive" disabled={management.isPending} onClick={() => deleteChat(a.id)}>Delete chat</Button>
    </div>}
    {state === 'waiting' && moderator && <div className="flex gap-2">
      <Button size="sm" disabled={decision.isPending} onClick={() => decision.mutate({id:a.id,approve:true})}>Confirm affiliation</Button>
      <Button size="sm" variant="outline" disabled={decision.isPending} onClick={() => decision.mutate({id:a.id,approve:false})}>Decline affiliation</Button>
    </div>}
  </div>)}</div>;
}
