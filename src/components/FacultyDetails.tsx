import { BadgeCheck, MapPin } from 'lucide-react';
import { Badge } from './ui/badge';
import type { Tables } from '@/integrations/supabase/types';

export function FacultyBadge() {
  return <Badge variant="secondary" className="inline-flex gap-1 whitespace-nowrap" aria-label="Verified faculty">
    <BadgeCheck aria-hidden="true" className="h-3.5 w-3.5" />Faculty
  </Badge>;
}

export function CabinDetails({ faculty }: { faculty: Tables<'verified_faculty'> }) {
  const parts = [
    ['Block', faculty.cabin_block], ['Floor', faculty.cabin_floor], ['Room', faculty.cabin_room],
  ].filter(([,value]) => value);
  if (!parts.length && !faculty.cabin_location) return null;
  return <section aria-label="Cabin location" className="my-3 text-left text-sm">
    <h3 className="mb-1 flex items-center gap-2 font-medium"><MapPin className="h-4 w-4 text-accent" />Cabin location</h3>
    <dl className="flex flex-wrap gap-x-5 gap-y-1">
      {parts.map(([label,value]) => <div key={label} className="min-w-0">
        <dt className="text-xs text-muted-foreground">{label}</dt><dd className="break-words">{value}</dd>
      </div>)}
    </dl>
    {faculty.cabin_location && <p className="break-words text-muted-foreground">{faculty.cabin_location}</p>}
  </section>;
}
