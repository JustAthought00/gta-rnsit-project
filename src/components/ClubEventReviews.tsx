import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';

export default function ClubEventReviews({ clubId, userId }: { clubId: string; userId: string }) {
  const cache = useQueryClient();
  const key = ['club-event-reviews',clubId,userId];
  const reviews = useQuery({
    queryKey: key,
    refetchInterval: 10000,
    queryFn: async () => {
      const {data,error} = await supabase.from('activities').select('id,title,description,date,time,venue')
        .eq('approval_club_id',clubId).eq('requested_club_reviewer_id',userId)
        .eq('approval_status','pending').order('created_at');
      if (error) throw error;
      return data;
    },
  });
  const review = useMutation({
    mutationFn: async ({id,status}: {id:string;status:'approved'|'rejected'}) => {
      const {data,error} = await supabase.from('activities').update({approval_status:status})
        .eq('id',id).eq('approval_status','pending').select('id');
      if (error) throw error;
      if (!data?.length) throw new Error('This request is no longer available to review.');
    },
    onSuccess: () => toast.success('Event review saved.'),
    onError: error => toast.error(error.message),
    onSettled: () => cache.invalidateQueries({queryKey:key}),
  });
  if (reviews.isError) return <p role="alert">Could not load event reviews.</p>;
  if (!reviews.data?.length) return null;
  return <section className="space-y-2" aria-label="Events awaiting your review">
    <h4 className="font-medium">Events awaiting your review</h4>
    {reviews.data.map(event => <div key={event.id} className="border-l pl-3 space-y-1">
      <Link className="text-primary underline" to={'/activity/'+event.id}>{event.title}</Link>
      <p className="text-sm">{[event.date,event.time,event.venue].filter(Boolean).join(' · ')}</p>
      <div className="flex gap-2">
        <Button size="sm" disabled={review.isPending} onClick={() => review.mutate({id:event.id,status:'approved'})}>Approve event</Button>
        <Button size="sm" variant="outline" disabled={review.isPending} onClick={() => review.mutate({id:event.id,status:'rejected'})}>Reject event</Button>
      </div>
    </div>)}
  </section>;
}
