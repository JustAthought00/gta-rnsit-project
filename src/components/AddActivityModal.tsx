import ActivityPhoto from '@/components/ActivityPhoto';
import { useState, useEffect, useRef } from 'react';
import { X, Users, User as UserIcon, ImagePlus, Trash2, CalendarClock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';

interface ActivityToEdit {
  id: string;
  title: string | null;
  description: string | null;
  category: string | null;
  date: string | null;
  time: string | null;
  venue: string | null;
  max_participants: number | null;
  requirements?: string | null;
  organizer_type?: string | null;
  group_name?: string | null;
  photo_url?: string | null;
  deadline?: string | null;
  ends_at?: string | null;
  registration_url?: string | null;
  resource_links?: { label: string; url: string }[];
  approval_club_id?: string | null;
  requested_club_reviewer_id?: string | null;
  chat_name?: string | null;
  chat_club_id?: string | null;
  requested_reviewer_id?: string | null;
}

interface AddActivityModalProps {
  isOpen: boolean;
  onClose: () => void;
  onActivityAdded?: () => void;
  activityToEdit?: ActivityToEdit | null;
}

const emptyForm = {
  title: '',
  description: '',
  category: '',
  date: '',
  time: '',
  venue: '',
  maxParticipants: '',
  requirements: '',
  organizerType: 'individual',
  groupName: '',
  photoUrl: '',
  chatRequested: false,
  clubId: '',
  chatName: '',
  external: false,
  registrationUrl: '',
  resources: [] as { label: string; url: string }[],
  deadline: '',
  endsAt: ''
};

// deadline is stored as timestamptz (UTC ISO from PostgREST) but the
// datetime-local input reads/writes wall-clock LOCAL time. Naively slicing the
// UTC string shifts the deadline by the timezone offset (and drifts again on
// every save), so convert explicitly in both directions.
const utcToLocalInput = (iso: string | null | undefined): string => {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const AddActivityModal = ({ isOpen, onClose, onActivityAdded, activityToEdit }: AddActivityModalProps) => {
  const isEditing = !!activityToEdit;
  const [isLoading, setIsLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [formData, setFormData] = useState(emptyForm);
  const [reviewerId, setReviewerId] = useState('');
  const [reviewerKind, setReviewerKind] = useState<'faculty'|'club_head'>('faculty');
  const [headClub, setHeadClub] = useState('');
  const [headId, setHeadId] = useState('');
  const [headOptions, setHeadOptions] = useState<{clubId:string; clubName:string; department:string; id:string; name:string}[]>([]);
  const [headError, setHeadError] = useState(false);
  const [faculty, setFaculty] = useState<{ user_id: string; full_name: string; department: string | null }[]>([]);
  const [clubs, setClubs] = useState<{ id: string; name: string; department: string }[]>([]);
  const [clubError, setClubError] = useState(false);
  const [facultyError, setFacultyError] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setReviewerId(activityToEdit?.requested_reviewer_id ?? '');
    setReviewerKind(activityToEdit?.requested_club_reviewer_id ? 'club_head' : 'faculty');
    setHeadClub(activityToEdit?.approval_club_id ?? '');
    setHeadId(activityToEdit?.requested_club_reviewer_id ?? '');
    setHeadError(false);
    setFacultyError(false);
    const loadFaculty = async () => {
      const [{ data: directory, error: directoryError }, { data: profiles, error: profileError }, { data: { user } }] = await Promise.all([
        supabase.from('teachers').select('user_id,full_name,department').order('full_name'),
        supabase.from('profiles').select('user_id').eq('role', 'teacher'),
        supabase.auth.getUser(),
      ]);
      if (directoryError || profileError) { setFacultyError(true); setFaculty([]); return; }
      const active = new Set(profiles?.map(profile => profile.user_id));
      setFaculty((directory ?? []).filter(teacher => active.has(teacher.user_id) && teacher.user_id !== user?.id));
    };
    void loadFaculty();
    const loadHeads = async () => {
      const [{data: appointments,error: appointmentError}, {data: clubs,error: clubsError}, {data: {user}}] = await Promise.all([
        supabase.from('club_appointments').select('user_id,club_id').eq('position','head'),
        supabase.from('official_clubs').select('id,name,department'),
        supabase.auth.getUser(),
      ]);
      if (appointmentError || clubsError) { setHeadError(true); return; }
      const ids = [...new Set((appointments ?? []).map(item => item.user_id))];
      const profiles = ids.length ? await supabase.from('profiles').select('user_id,full_name,role').in('user_id',ids) : {data:[],error:null};
      if (profiles.error) { setHeadError(true); return; }
      setHeadOptions((appointments ?? []).flatMap(item => {
        const club = clubs?.find(c => c.id === item.club_id);
        const profile = profiles.data?.find(p => p.user_id === item.user_id && p.role === 'student' && p.user_id !== user?.id);
        return club && profile ? [{clubId:club.id,clubName:club.name,department:club.department,id:profile.user_id,name:profile.full_name}] : [];
      }));
    };
    void loadHeads();
    let active = true;
    void supabase.rpc('activity_chat_clubs').then(({data,error}) => {
      if (active) { setClubs(data ?? []); setClubError(!!error); }
    });
    if (activityToEdit) {
      setFormData({
        title: activityToEdit.title || '',
        description: activityToEdit.description || '',
        category: activityToEdit.category || '',
        date: activityToEdit.date || '',
        time: activityToEdit.time || '',
        venue: activityToEdit.venue || '',
        maxParticipants: activityToEdit.max_participants?.toString() || '',
        requirements: activityToEdit.requirements || '',
        organizerType: activityToEdit.organizer_type === 'group' ? 'group' : 'individual',
        groupName: activityToEdit.group_name || '',
        photoUrl: activityToEdit.photo_url || '',
        chatRequested: !!activityToEdit.chat_name,
        clubId: activityToEdit.chat_name ? (activityToEdit.chat_club_id ?? 'independent') : '',
        chatName: activityToEdit.chat_name ?? '',
        external: !!activityToEdit.registration_url,
        registrationUrl: activityToEdit.registration_url || '',
        resources: activityToEdit.resource_links || [],
        deadline: utcToLocalInput(activityToEdit.deadline),
        endsAt: utcToLocalInput(activityToEdit.ends_at)
      });
    } else {
      setFormData(emptyForm);
    }
    return () => { active = false; };
  }, [isOpen, activityToEdit]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      toast.error('Photo must be less than 5MB');
      return;
    }

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      toast.error('Please sign in to add a photo');
      return;
    }

    setUploading(true);
    const fileExt = file.name.split('.').pop();
    const filePath = `${user.id}/activity-${Date.now()}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from('activity-photos')
      .upload(filePath, file, { upsert: true });

    if (uploadError) {
      toast.error('Failed to upload photo');
      setUploading(false);
      return;
    }

    const { data: { publicUrl } } = supabase.storage
      .from('activity-photos')
      .getPublicUrl(filePath);

    setFormData(prev => ({ ...prev, photoUrl: publicUrl }));
    setUploading(false);
    toast.success('Photo uploaded!');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        toast.error('Please sign in to add an activity');
        setIsLoading(false);
        return;
      }

      const { data: profileData } = await supabase
        .from('profiles')
        .select('role')
        .eq('user_id', user.id)
        .maybeSingle();
      const isTeacher = profileData?.role === 'teacher';

      const start = new Date(`${formData.date}T${formData.time}`);
      const end = formData.endsAt ? new Date(formData.endsAt) : null;
      if (end && (Number.isNaN(end.getTime()) || end <= start || end <= new Date())) {
        toast.error('The event end must be after its start and in the future.');
        return;
      }

      const payload = {
        title: formData.title,
        description: formData.description,
        category: formData.category,
        date: formData.date,
        time: formData.time,
        venue: formData.venue,
        max_participants: parseInt(formData.maxParticipants) || null,
        requirements: formData.requirements || null,
        organizer_type: formData.organizerType,
        group_name: formData.organizerType === 'group' && formData.groupName.trim() ? formData.groupName.trim() : null,
        photo_url: formData.photoUrl || null,
        deadline: formData.deadline ? new Date(formData.deadline).toISOString() : null,
        ends_at: end?.toISOString() ?? null,
        registration_url: formData.external ? formData.registrationUrl.trim() : null,
        resource_links: formData.resources.map(({label,url}) => ({ label: label.trim(), url: url.trim() })),
        chat_club_id: formData.chatRequested && formData.clubId !== 'independent' ? formData.clubId : null,
        chat_name: formData.chatRequested ? formData.chatName.trim() : null,
        approval_club_id: reviewerKind === 'club_head' ? headClub : null,
        requested_club_reviewer_id: reviewerKind === 'club_head' ? headId : null,
        requested_reviewer_id: reviewerKind === 'faculty' ? reviewerId || null : null
      };

      const { data, error } = isEditing
        ? await supabase.from('activities').update(payload).eq('id', activityToEdit!.id).eq('user_id', user.id).select('id')
        : await supabase.from('activities').insert({ user_id: user.id, approval_status: isTeacher && !reviewerId && reviewerKind === 'faculty' ? 'approved' : 'pending', ...payload }).select('id');

      if (error) {
        toast.error(`Failed to ${isEditing ? 'update' : 'add'} activity: ` + error.message);
      } else if (!data?.length) {
        toast.error('Activity could not be saved. It may have been removed.');
      } else {
        if (isEditing) {
          toast.success('Activity updated. Changes to a reviewed event require faculty review again.');
        } else if (isTeacher && !reviewerId && reviewerKind === 'faculty') {
          toast.success('Activity published successfully!');
        } else {
          toast.success(reviewerKind === 'club_head' ? 'Activity submitted to the selected club head.' : reviewerId ? 'Activity submitted to the selected faculty member for approval.' : 'Activity submitted for faculty approval.');
        }
        setFormData(emptyForm);
        onActivityAdded?.();
        onClose();
      }
    } catch (error) {
      toast.error('An unexpected error occurred');
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center z-50 p-0 sm:p-4">
      <div className="bg-background w-full rounded-t-2xl sm:rounded-lg max-w-2xl sm:max-h-[90vh] max-h-[92dvh] overflow-y-auto sm:mx-auto overscroll-contain">
        <div className="sticky top-0 z-10 bg-background p-4 sm:p-6 border-b border-border flex justify-between items-center gap-2">
          <h2 className="text-lg sm:text-2xl font-bold text-foreground">{isEditing ? 'Edit Activity/Event' : 'Add Activity/Event'}</h2>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="h-5 w-5" />
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4">
          <fieldset className="space-y-2">
            <legend>How should students register?</legend>
            <select aria-label="Registration method" className="w-full rounded-md border bg-background p-2" value={formData.external ? 'external' : 'app'} onChange={e => setFormData({...formData, external: e.target.value === 'external'})}>
              <option value="app">Join in GTA</option><option value="external">External registration form</option>
            </select>
            {formData.external && <>
              <Label htmlFor="registration-url">Registration form URL</Label>
              <Input id="registration-url" type="url" pattern="https://.+" required placeholder="https://" value={formData.registrationUrl} onChange={e => setFormData({...formData, registrationUrl: e.target.value})} />
              <p className="text-sm text-muted-foreground">Collect each student's RNSIT email in your form. Confirm attendees on the event page.</p>
            </>}
          </fieldset>
          <fieldset className="space-y-2">
            <legend>Event resources (optional)</legend>
            {formData.resources.map((resource, index) => <div className="flex flex-wrap gap-2" key={index}>
              {(['label','url'] as const).map(field => <Input key={field} aria-label={`Resource ${index + 1} ${field}`} placeholder={field === 'label' ? 'Label (e.g. Venue map)' : 'https://'} type={field === 'url' ? 'url' : 'text'} pattern={field === 'url' ? 'https://.+' : '.*\\S.*'} required value={resource[field]} onChange={e => setFormData({...formData, resources: formData.resources.map((r,i) => i === index ? {...r, [field]: e.target.value} : r)})} />)}
              <Button type="button" variant="ghost" onClick={() => setFormData({...formData, resources: formData.resources.filter((_,i) => i !== index)})}>Remove link</Button>
            </div>)}
            <Button type="button" variant="outline" onClick={() => setFormData({...formData, resources: [...formData.resources, {label:'',url:''}]})}>Add resource link</Button>
          </fieldset>
          <div>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={formData.chatRequested} onChange={e => { setFormData({...formData, chatRequested: e.target.checked}); if (e.target.checked) setReviewerKind('faculty'); }} />
              Request an activity chat
            </label>
            {formData.chatRequested && <fieldset className="space-y-2">
              <Label htmlFor="chat-club">Chat location</Label>
              <select id="chat-club" required value={formData.clubId} className="w-full border rounded-md bg-background p-2"
                onChange={e => setFormData({...formData, clubId: e.target.value})}>
                <option value="">Select a club or an independent event</option>
                <option value="independent">Independent event</option>
                {clubs.map(club => <option key={club.id} value={club.id}>{club.name} · {club.department}</option>)}
              </select>
              {clubError && <p role="alert">Could not load clubs. Reopen the form to retry.</p>}
              <Label htmlFor="subgroup-name">Subgroup name</Label>
              <Input id="subgroup-name" required maxLength={100} value={formData.chatName}
                onChange={e => setFormData({...formData, chatName: e.target.value})} />
            </fieldset>}
            {!formData.chatRequested && <div className="space-y-2">
              <Label htmlFor="reviewer-kind">Who should review this event?</Label>
              <select id="reviewer-kind" className="w-full border rounded-md bg-background p-2" value={reviewerKind}
                onChange={e => setReviewerKind(e.target.value as 'faculty'|'club_head')}>
                <option value="faculty">Faculty</option>
                <option value="club_head">Club head</option>
              </select>
            </div>}
            {reviewerKind === 'club_head' ? <fieldset className="space-y-2">
              <Label htmlFor="review-club">Club</Label>
              <select id="review-club" required className="w-full border rounded-md bg-background p-2" value={headClub}
                onChange={e => { setHeadClub(e.target.value); setHeadId(''); }}>
                <option value="">Select a club</option>
                {[...new Map(headOptions.map(head => [head.clubId,head])).values()].map(head =>
                  <option key={head.clubId} value={head.clubId}>{head.clubName} · {head.department}</option>)}
              </select>
              <Label htmlFor="review-head">Club head</Label>
              <select id="review-head" required className="w-full border rounded-md bg-background p-2" value={headId} onChange={e => setHeadId(e.target.value)}>
                <option value="">Select a club head</option>
                {headOptions.filter(head => head.clubId === headClub).map(head => <option key={head.id} value={head.id}>{head.name}</option>)}
              </select>
              {headError && <p role="alert">Could not load club heads. Reopen the form to retry.</p>}
            </fieldset> : <>
            <Label htmlFor="event-reviewer">Request approval from a professor {formData.chatRequested ? '(required for chat)' : '(optional)'}</Label>
            <select required={formData.chatRequested} id="event-reviewer" value={reviewerId} onChange={e => setReviewerId(e.target.value)} className="w-full px-3 py-2 border rounded-md bg-background text-foreground border-border">
              <option value="">Any faculty member</option>
              {reviewerId && !faculty.some(person => person.user_id === reviewerId) && <option value={reviewerId}>Previously selected faculty member</option>}
              {faculty.map(person => <option key={person.user_id} value={person.user_id}>{person.full_name}{person.department ? ` — ${person.department}` : ''}</option>)}
            </select>
            <p className="text-xs text-muted-foreground mt-1">If selected, only this faculty member can approve or reject the request. Without a selection, student events go to the general faculty queue; new faculty events publish immediately.</p>
            {facultyError && <p role="alert" className="text-sm text-destructive">Faculty list could not be loaded. Try reopening this form.</p>}
            </>}
          </div>
          <div>
            <Label htmlFor="title">Activity Title *</Label>
            <Input
              id="title"
              required
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              placeholder="e.g., Weekend Coding Workshop, Study Group"
            />
          </div>

          <div>
            <Label htmlFor="description">Description *</Label>
            <Textarea
              id="description"
              required
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Describe the activity and what participants can expect"
              rows={4}
            />
          </div>

          <div>
            <Label>Cover Photo (Optional)</Label>
            <div className="mt-1.5 relative h-36 rounded-md overflow-hidden border border-border bg-muted/40 flex items-center justify-center">
              {formData.photoUrl ? (
                <>
                  <ActivityPhoto url={formData.photoUrl} alt="Activity cover" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, photoUrl: '' })}
                    className="absolute top-2 right-2 bg-destructive/90 text-white rounded-full p-1.5 hover:bg-destructive transition-colors"
                    title="Remove photo"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  disabled={uploading}
                  className="flex items-center gap-2 text-sm text-muted-foreground hover:text-primary transition-colors"
                >
                  <ImagePlus className="h-5 w-5" />
                  {uploading ? 'Uploading...' : 'Upload a cover photo'}
                </button>
              )}
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="hidden"
              />
            </div>
          </div>

          <div>
            <Label htmlFor="category">Category *</Label>
            <select
              id="category"
              required
              value={formData.category}
              onChange={(e) => setFormData({ ...formData, category: e.target.value })}
              className="w-full px-3 py-2 border rounded-md bg-background text-foreground border-border"
            >
              <option value="">Select a category</option>
              <option value="Academic">Academic</option>
              <option value="Sports">Sports</option>
              <option value="Technology">Technology</option>
              <option value="Arts & Culture">Arts & Culture</option>
              <option value="Social">Social</option>
              <option value="Career">Career</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div>
            <Label>Hosted by *</Label>
            <div className="grid grid-cols-2 gap-4 mt-1.5">
              <button
                type="button"
                onClick={() => setFormData({ ...formData, organizerType: 'individual' })}
                className={`flex items-center gap-2 px-3 py-2.5 rounded-md border text-sm font-medium transition-colors ${
                  formData.organizerType === 'individual'
                    ? 'border-primary/50 bg-primary/10 text-primary'
                    : 'border-border bg-background text-muted-foreground hover:border-primary/30'
                }`}
              >
                <UserIcon className="h-4 w-4" />
                Individual
              </button>
              <button
                type="button"
                onClick={() => setFormData({ ...formData, organizerType: 'group' })}
                className={`flex items-center gap-2 px-3 py-2.5 rounded-md border text-sm font-medium transition-colors ${
                  formData.organizerType === 'group'
                    ? 'border-accent/50 bg-accent/10 text-accent'
                    : 'border-border bg-background text-muted-foreground hover:border-accent/30'
                }`}
              >
                <Users className="h-4 w-4" />
                Club / Group
              </button>
            </div>
          </div>

          {formData.organizerType === 'group' && (
            <div>
              <Label htmlFor="groupName">Club / Group Name *</Label>
              <Input
                id="groupName"
                required
                value={formData.groupName}
                onChange={(e) => setFormData({ ...formData, groupName: e.target.value })}
                placeholder="e.g., Cyber Security Club, Music Collective"
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="date">Date *</Label>
              <Input
                id="date"
                required
                type="date"
                value={formData.date}
                onChange={(e) => setFormData({ ...formData, date: e.target.value })}
              />
            </div>

            <div>
              <Label htmlFor="time">Time *</Label>
              <Input
                id="time"
                required
                type="time"
                value={formData.time}
                onChange={(e) => setFormData({ ...formData, time: e.target.value })}
              />
            </div>
          </div>

          <div>
            <Label htmlFor="venue">Venue *</Label>
            <Input
              id="venue"
              required
              value={formData.venue}
              onChange={(e) => setFormData({ ...formData, venue: e.target.value })}
              placeholder="e.g., Main Campus, Lab 301, Online"
            />
          </div>

          <div>
            <Label htmlFor="endsAt">Event end time {isEditing ? '(optional for existing events)' : '*'}</Label>
            <Input id="endsAt" type="datetime-local" required={!isEditing} value={formData.endsAt}
              onChange={e => setFormData({...formData, endsAt: e.target.value})} />
            <p className="text-sm text-muted-foreground">The event and its activity chat will be deleted after this time.</p>
          </div>

          <div>
            <Label htmlFor="deadline">Registration Deadline (Optional)</Label>
            <div className="relative">
              <Input
                id="deadline"
                type="datetime-local"
                value={formData.deadline}
                onChange={(e) => setFormData({ ...formData, deadline: e.target.value })}
                className="pl-10"
              />
              <CalendarClock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            </div>
            <p className="text-xs text-muted-foreground mt-1">If set, registration closes at this time. The activity remains visible until it ends.</p>
          </div>

          <div>
            <Label htmlFor="maxParticipants">Max Participants *</Label>
            <Input
              id="maxParticipants"
              required
              type="number"
              min="1"
              value={formData.maxParticipants}
              onChange={(e) => setFormData({ ...formData, maxParticipants: e.target.value })}
              placeholder="e.g., 50"
            />
          </div>

          <div className="sticky bottom-0 -mx-4 sm:mx-0 px-4 sm:px-0 pt-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] sm:pb-0 bg-background sm:bg-transparent border-t border-border/40 sm:border-0 flex gap-3">
            <Button type="button" variant="outline" onClick={onClose} className="flex-1">
              Cancel
            </Button>
            <Button type="submit" className="flex-1" disabled={isLoading}>
              {isLoading ? (isEditing ? 'Saving...' : 'Adding...') : (isEditing ? 'Save Changes' : 'Add Activity')}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddActivityModal;
