import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Badge } from '@/components/ui/badge';

export default function ClubTags({ userId }: { userId: string }) {
  const tags = useQuery({
    queryKey: ['club-tags', userId],
    queryFn: async () => {
      const { data, error } = await supabase.from('club_appointments')
        .select('position, official_clubs(id,name,department)').eq('user_id', userId);
      if (error) throw error;
      return data;
    },
  });
  if (tags.isError) return <small role="alert">Club tags could not be loaded.</small>;
  return <div className="flex flex-wrap gap-2">
    {tags.data?.map(({ position, official_clubs: club }) => club && (
      <Badge key={club.id + position} variant="secondary">
        {club.name} · {club.department} · Club {position}
      </Badge>
    ))}
  </div>;
}
