import ActivityPhoto from '@/components/ActivityPhoto';
import { ActivitySubgroup } from './ActivitySubgroups';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Users, Calendar, MapPin, Clock, Crown, MessageCircle, Pencil, Trash2, UserCheck, UserMinus, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import MessagesModal from './MessagesModal';
import NebulaBackground from './NebulaBackground';
import AddActivityModal from './AddActivityModal';
import type { Tables } from '@/integrations/supabase/types';
import type { User } from '@supabase/supabase-js';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

const ActivityDetail = () => {
  const { activityId } = useParams();
  const navigate = useNavigate();
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [showMessagesModal, setShowMessagesModal] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [dbActivity, setDbActivity] = useState<(Tables<'activities'> & { profiles: { full_name: string | null; department: string | null; academic_year: string | null } | null }) | null>(null);
  const [loading, setLoading] = useState(true);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [participantIds, setParticipantIds] = useState<string[]>([]);
  const [attendeeEmail, setAttendeeEmail] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [joining, setJoining] = useState(false);

  const [reviews, setReviews] = useState<(Tables<'reviews'> & { profile: Partial<Tables<'profiles'>> | null })[]>([]);
  const [newRating, setNewRating] = useState(5);
  const [newComment, setNewComment] = useState('');
  const [editingReviewId, setEditingReviewId] = useState<string | null>(null);
  const [editingRating, setEditingRating] = useState(5);
  const [editingComment, setEditingComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  // Check auth and fetch activity
  useEffect(() => {
    const checkAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        setUser(session.user);
        setIsSignedIn(true);
      }
    };
    checkAuth();
    fetchActivity();
    fetchParticipants();
  }, [activityId]);

  const fetchParticipants = async () => {
    if (!activityId) return;
    const { data } = await supabase
      .from('activity_participants')
      .select('user_id')
      .eq('activity_id', activityId);
    setParticipantIds(data?.map(p => p.user_id) || []);
  };

  const fetchActivity = async () => {
    // First check if it's a UUID (database activity)
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (activityId && uuidRegex.test(activityId)) {
      const { data } = await supabase
        .from('activities')
        .select('*')
        .eq('id', activityId)
        .maybeSingle();

      if (data) {
        // No FK between activities and profiles for PostgREST to auto-embed —
        // both just reference auth.users independently — so fetch the owner separately.
        const { data: ownerProfile } = await supabase
          .from('profiles')
          .select('full_name, department, academic_year')
          .eq('user_id', data.user_id)
          .maybeSingle();
        setDbActivity({ ...data, profiles: ownerProfile });
        loadReviews(data.id);
      }
    }
    setLoading(false);
  };

  const loadReviews = async (targetId: string) => {
    const { data } = await supabase
      .from('reviews')
      .select('*')
      .eq('target_id', targetId)
      .eq('target_type', 'activity')
      .order('created_at', { ascending: false });

    if (data && data.length > 0) {
      const userIds = [...new Set(data.map(r => r.user_id))];
      const { data: profilesData } = await supabase
        .from('profiles')
        .select('user_id, full_name, avatar_url')
        .in('user_id', userIds);
      const profileMap = new Map(profilesData?.map(p => [p.user_id, p]));
      setReviews(data.map(r => ({ ...r, profile: profileMap.get(r.user_id) })));
    } else {
      setReviews([]);
    }
  };

  const submitReview = async () => {
    if (!user || !activityId) {
      toast.error('Please sign in to leave a review');
      return;
    }
    setSubmittingReview(true);
    const { error } = await supabase.from('reviews').insert({
      user_id: user.id,
      target_id: activityId,
      target_type: 'activity',
      rating: newRating,
      comment: newComment.trim() || null,
    });
    if (error) {
      toast.error(error.message.includes('duplicate') ? 'You already reviewed this activity' : 'Failed to submit review');
    } else {
      toast.success('Review submitted!');
      setNewComment('');
      setNewRating(5);
      loadReviews(activityId);
    }
    setSubmittingReview(false);
  };

  const startEditingReview = (review: { id: string; rating: number; comment: string | null }) => {
    setEditingReviewId(review.id);
    setEditingRating(review.rating);
    setEditingComment(review.comment || '');
  };

  const saveReview = async (reviewId: string) => {
    if (!user || !activityId) return;
    setSubmittingReview(true);
    const { error } = await supabase
      .from('reviews')
      .update({ rating: editingRating, comment: editingComment.trim() || null })
      .eq('id', reviewId)
      .eq('user_id', user.id);
    if (error) {
      toast.error('Failed to update review: ' + error.message);
    } else {
      toast.success('Review updated!');
      setEditingReviewId(null);
      loadReviews(activityId);
    }
    setSubmittingReview(false);
  };

  const deleteReview = async (reviewId: string) => {
    if (!user) return;
    const { error } = await supabase
      .from('reviews')
      .delete()
      .eq('id', reviewId)
      .eq('user_id', user.id);
    if (error) {
      toast.error('Failed to delete review: ' + error.message);
    } else {
      toast.success('Review deleted');
      loadReviews(activityId);
    }
  };

  const activityExpired = dbActivity?.deadline ? new Date(dbActivity.deadline).getTime() < Date.now() : false;

  const handleMessageOrganizer = () => {
    if (!user) {
      navigate('/auth');
      return;
    }
    setShowMessagesModal(true);
  };

  const deleteActivity = async () => {
    if (!activityId) return;
    setDeleting(true);
    const { error } = await supabase.from('activities').delete().eq('id', activityId);
    setDeleting(false);
    if (error) {
      toast.error('Failed to delete activity: ' + error.message);
      return;
    }
    toast.success('Activity deleted');
    navigate('/');
  };

  const isJoined = user ? participantIds.includes(user.id) : false;
  const isFull = dbActivity?.max_participants ? participantIds.length >= dbActivity.max_participants : false;

  const toggleJoin = async () => {
    if (!user || !activityId) {
      navigate('/auth');
      return;
    }
    setJoining(true);
    if (isJoined) {
      const { error } = await supabase
        .from('activity_participants')
        .delete()
        .eq('activity_id', activityId)
        .eq('user_id', user.id);
      if (error) {
        toast.error('Failed to leave: ' + error.message);
      } else {
        toast.success('You left this activity');
        setParticipantIds(prev => prev.filter(id => id !== user.id));
      }
    } else {
      if (isFull) {
        toast.error('This activity is full');
        setJoining(false);
        return;
      }
      const { error } = await supabase
        .from('activity_participants')
        .insert({ activity_id: activityId, user_id: user.id });
      if (error) {
        toast.error('Failed to join: ' + error.message);
      } else {
        toast.success("You're in!");
        setParticipantIds(prev => [...prev, user.id]);
      }
    }
    setJoining(false);
  };

  // All activities come from the database — nothing hardcoded
  const activity = dbActivity ? {
    title: dbActivity.title,
    description: dbActivity.description || 'No description provided',
    category: dbActivity.category,
    maxParticipants: dbActivity.max_participants,
    owner: dbActivity.profiles,
    ownerUserId: dbActivity.user_id,
    date: dbActivity.date,
    time: dbActivity.time,
    venue: dbActivity.venue,
    requirements: dbActivity.requirements,
    organizer_type: dbActivity.organizer_type,
    group_name: dbActivity.group_name,
    deadline: dbActivity.deadline,
    approval_status: dbActivity.approval_status,
  } : null;

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <NebulaBackground />
        <div className="relative z-10 text-center">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Loading activity...</p>
        </div>
      </div>
    );
  }

  if (!activity) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center relative">
        <NebulaBackground />
        <div className="text-center relative z-10">
          <h1 className="text-2xl font-bold mb-4 text-foreground">Activity not found</h1>
          <p className="text-muted-foreground mb-4">This activity may have been removed or doesn't exist.</p>
          <Button onClick={() => navigate('/')} className="plasma-button text-primary-foreground">
            Go back home
          </Button>
        </div>
      </div>
    );
  }

  const handleSignIn = () => {
    navigate('/auth');
  };

  return (
    <div className="min-h-screen bg-background relative">
      <NebulaBackground />
      
      {/* Header */}
      <header className="glass-header sticky top-0 z-50">
        <div className="container mx-auto px-4 py-3">
          <div className="flex items-center justify-between flex-wrap gap-y-2">
            <div className="flex items-center space-x-4 flex-1 min-w-0">
              <Button 
                variant="ghost" 
                size="sm"
                onClick={() => navigate('/')}
                className="text-foreground/70 hover:text-foreground hover:bg-primary/10 shrink-0"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Home
              </Button>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl md:text-2xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent leading-tight truncate">
                  {activity.title}
                </h1>
                <p className="text-muted-foreground text-xs sm:text-sm truncate">{activity.description}</p>
              </div>
            </div>
            
            <div className="flex items-center gap-1 md:gap-2 shrink-0">
              {user?.id === activity.ownerUserId && (
                <>
                  <Button variant="ghost" size="sm" onClick={() => setShowEditModal(true)} className="text-foreground/70 hover:text-foreground hover:bg-primary/10 px-2 md:px-3">
                    <Pencil className="h-4 w-4 md:mr-2" />
                    <span className="hidden md:inline">Edit</span>
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setShowDeleteConfirm(true)} className="text-foreground/70 hover:text-destructive px-2 md:px-3">
                    <Trash2 className="h-4 w-4 md:mr-2" />
                    <span className="hidden md:inline">Delete</span>
                  </Button>
                </>
              )}
              {!isSignedIn && (
                <Button onClick={handleSignIn} className="plasma-button text-primary-foreground px-3 md:px-4">
                  Sign In to Join
                </Button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative z-10">
        <div className={`h-48 relative flex items-center justify-center ${dbActivity?.photo_url ? '' : 'bg-gradient-to-br from-primary/30 via-accent/20 to-primary/10'}`}>
          {dbActivity?.photo_url ? (
            <ActivityPhoto
              url={dbActivity.photo_url}
              alt={dbActivity.title || 'Activity'}
              className="w-full h-full object-cover"
            />
          ) : (
            <Calendar className="h-16 w-16 text-primary/60" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-transparent" />
        </div>
        <div className="absolute bottom-4 left-4 right-4 text-foreground">
          <div className="flex flex-wrap items-center gap-3">
            {activity.category && (
              <div className="flex items-center space-x-2 bg-card/50 backdrop-blur-sm px-3 py-1.5 rounded-lg">
                <Badge className="bg-accent/20 text-accent border-accent/30">{activity.category}</Badge>
              </div>
            )}
            {activity.approval_status === 'pending' && (
              <div className="flex items-center space-x-2 bg-card/50 backdrop-blur-sm px-3 py-1.5 rounded-lg">
                <Badge className="bg-yellow-500/20 text-yellow-400 border-yellow-500/30">Pending Approval</Badge>
              </div>
            )}
            {activityExpired && (
              <div className="flex items-center space-x-2 bg-card/50 backdrop-blur-sm px-3 py-1.5 rounded-lg">
                <Badge className="bg-muted text-muted-foreground border-border">Registration Closed</Badge>
              </div>
            )}
            {activity.maxParticipants && (
              <div className="flex items-center space-x-2 bg-card/50 backdrop-blur-sm px-3 py-1.5 rounded-lg">
                <Users className="h-5 w-5 text-primary" />
                <span className="font-semibold">
                  {participantIds.length} / {activity.maxParticipants} joined
                  {isFull && ' — Full'}
                </span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Activity Details */}
      {activity && (
        <section className="py-8 px-4 relative z-10">
          <div className="container mx-auto">
            <Card className="crystal-card">
              <CardHeader>
                <CardTitle className="text-foreground flex items-center gap-2">
                  <Crown className="h-5 w-5 text-primary" />
                  Activity Details
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {activity.organizer_type !== 'group' && activity.owner && (
                    <div className="flex items-center gap-3">
                      <Avatar className="h-10 w-10 border-2 border-primary/30">
                        <AvatarFallback className="bg-primary/20 text-primary">
                          {activity.owner.full_name?.charAt(0) || 'U'}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="font-medium text-foreground">Organized by {activity.owner.full_name}</p>
                        {(activity.owner.department || activity.owner.academic_year) && (
                            <p className="text-sm text-muted-foreground">
                              {[activity.owner.department, activity.owner.academic_year].filter(Boolean).join(' • ')}
                            </p>
                          )}
                      </div>
                    </div>
                  )}
                  {activity.organizer_type === 'group' && (
                    <div className="flex items-center gap-3">
                      <Avatar className="h-10 w-10 border-2 border-accent/30">
                        <AvatarFallback className="bg-accent/20 text-accent">
                          <Users className="h-5 w-5" />
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="font-medium text-foreground">Hosted by {activity.group_name || 'a campus club'}</p>
                        <p className="text-sm text-muted-foreground">Club / Group</p>
                      </div>
                    </div>
                  )}
                  {activity.date && (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Calendar className="h-4 w-4 text-primary" />
                      <span>{activity.date}</span>
                    </div>
                  )}
                  {activity.time && (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Clock className="h-4 w-4 text-accent" />
                      <span>{activity.time}</span>
                    </div>
                  )}
                  {dbActivity?.ends_at && <p className="text-sm">Event ends {new Date(dbActivity.ends_at).toLocaleString()}</p>}
                  {activity.deadline && (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Clock className="h-4 w-4 text-primary" />
                      <span>Registration closes {new Date(activity.deadline).toLocaleString()}</span>
                    </div>
                  )}
                  {activity.venue && (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <MapPin className="h-4 w-4 text-primary" />
                      <span>{activity.venue}</span>
                    </div>
                  )}
                </div>
                {dbActivity?.chat_name && <ActivitySubgroup key={dbActivity.id} activity={dbActivity} userId={user?.id} joined={isJoined} />}
                {!!dbActivity?.resource_links?.length && <section className="space-y-1">
                  <h3 className="font-medium">Event resources</h3>
                  {dbActivity.resource_links.map((link,i) => <a className="block text-primary underline" key={i} href={link.url} target="_blank" rel="noopener noreferrer">{link.label}</a>)}
                </section>}
                {dbActivity?.registration_url && (user?.id === activity.ownerUserId || activity.approval_status === 'pending') &&
                  <a className="block text-primary underline break-all" href={dbActivity.registration_url} target="_blank" rel="noopener noreferrer">Review registration form · {dbActivity.registration_url}</a>}
                {dbActivity?.registration_url && user?.id === activity.ownerUserId && activity.approval_status === 'approved' &&
                  <form className="space-y-2" onSubmit={async e => {
                    e.preventDefault();
                    setConfirming(true);
                    try {
                      const { error } = await supabase.rpc('confirm_external_registration', {p_activity: dbActivity.id, p_email: attendeeEmail.trim()});
                      if (error) { toast.error(error.message); return; }
                      setAttendeeEmail('');
                      toast.success('Participant confirmed');
                      await fetchParticipants();
                    } finally { setConfirming(false); }
                  }}>
                    <label htmlFor="attendee-email">Confirm a participant from your registration form</label>
                    <input id="attendee-email" type="email" required placeholder="Student’s RNSIT email" className="w-full rounded-md border bg-background p-2" value={attendeeEmail} onChange={e => setAttendeeEmail(e.target.value)} />
                    <Button disabled={confirming}>Confirm participant</Button>
                  </form>}
                {isJoined && <p className="text-sm">You’re registered for this event.</p>}
                {activity.requirements && (
                  <div className="pt-4 border-t border-border/50">
                    <p className="text-sm text-muted-foreground">
                      <span className="font-medium text-foreground">Requirements:</span> {activity.requirements}
                    </p>
                  </div>
                )}
                {user?.id !== activity.ownerUserId && (
                  <div className="pt-4 border-t border-border/50 flex flex-col sm:flex-row sm:flex-wrap gap-2 sm:gap-3">
                    {(activityExpired || activity.approval_status !== 'approved') ? (
                      <p className="text-sm text-muted-foreground flex items-center gap-2">
                        <Clock className="h-4 w-4" />
                        {activityExpired ? 'Registration is closed for this event.' : 'This event is awaiting approval and will open for registration soon.'}
                      </p>
                    ) : dbActivity?.registration_url && !isJoined ? (
                      isFull ? <Button disabled>Activity full</Button> :
                        <Button asChild><a href={dbActivity.registration_url} target="_blank" rel="noopener noreferrer">Register on external form</a></Button>
                    ) : (
                      <Button
                        variant={isJoined ? 'outline' : 'default'}
                        className={`${isJoined ? 'border-primary/40' : 'plasma-button text-primary-foreground'} w-full sm:w-auto`}
                        onClick={toggleJoin}
                        disabled={joining || (!isJoined && isFull && isSignedIn)}
                      >
                        {isJoined ? <UserMinus className="h-4 w-4 mr-2" /> : <UserCheck className="h-4 w-4 mr-2" />}
                        {!isSignedIn
                          ? 'Sign In to Join'
                          : joining
                            ? 'Please wait...'
                            : isJoined
                              ? 'Leave Activity'
                              : isFull
                                ? 'Activity Full'
                                : 'Join Activity'}
                      </Button>
                    )}
                    {activity.approval_status !== 'pending' && (
                      <Button
                        variant="outline"
                        className="border-primary/40 w-full sm:w-auto"
                        onClick={handleMessageOrganizer}
                      >
                        <MessageCircle className="h-4 w-4 mr-2" />
                        {isSignedIn ? 'Message the Organizer' : 'Sign In to Message the Organizer'}
                      </Button>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </section>
      )}

      {/* Reviews */}
      <section className="pb-8 px-4 relative z-10">
        <div className="container mx-auto">
          <Card className="crystal-card">
            <CardHeader>
              <CardTitle className="text-foreground flex items-center gap-2">
                <Star className="h-5 w-5 text-accent" />
                Reviews {reviews.length > 0 && `(${(reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1)} avg)`}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {user && user.id !== activity.ownerUserId && !reviews.some(r => r.user_id === user.id) && (
                <div className="p-4 bg-muted/30 rounded-lg space-y-3">
                  <p className="text-sm font-medium text-foreground">Leave a review</p>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map(star => (
                      <button key={star} onClick={() => setNewRating(star)} type="button">
                        <Star className={`h-5 w-5 ${star <= newRating ? 'fill-accent text-accent' : 'text-muted-foreground'}`} />
                      </button>
                    ))}
                  </div>
                  <Textarea
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    placeholder="Write your review..."
                    className="bg-background border-border"
                  />
                  <Button onClick={submitReview} disabled={submittingReview} size="sm" className="plasma-button text-primary-foreground">
                    {submittingReview ? 'Submitting...' : 'Submit Review'}
                  </Button>
                </div>
              )}

              {reviews.length === 0 ? (
                <p className="text-muted-foreground text-sm text-center py-4">No reviews yet. Be the first!</p>
              ) : (
                reviews.map(review => (
                  <div key={review.id} className="p-3 rounded-lg bg-muted/20">
                    <div className="flex gap-3">
                      <Avatar className="h-8 w-8">
                        <AvatarImage src={review.profile?.avatar_url} />
                        <AvatarFallback className="bg-primary/20 text-primary text-xs">
                          {review.profile?.full_name?.charAt(0) || 'U'}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-foreground">{review.profile?.full_name || 'Anonymous'}</span>
                          <div className="flex">
                            {[1, 2, 3, 4, 5].map(s => (
                              <Star key={s} className={`h-3 w-3 ${s <= review.rating ? 'fill-accent text-accent' : 'text-muted-foreground'}`} />
                            ))}
                          </div>
                          {user && review.user_id === user.id && editingReviewId !== review.id && (
                            <div className="ml-auto flex items-center gap-1">
                              <Button variant="ghost" size="sm" className="h-6 px-2 text-muted-foreground hover:text-primary" onClick={() => startEditingReview(review)}>
                                <Pencil className="h-3 w-3" />
                              </Button>
                              <Button variant="ghost" size="sm" className="h-6 px-2 text-muted-foreground hover:text-destructive" onClick={() => deleteReview(review.id)}>
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </div>
                          )}
                        </div>
                        {editingReviewId === review.id ? (
                          <div className="mt-2 space-y-2">
                            <div className="flex gap-1">
                              {[1, 2, 3, 4, 5].map(star => (
                                <button key={star} onClick={() => setEditingRating(star)} type="button">
                                  <Star className={`h-5 w-5 ${star <= editingRating ? 'fill-accent text-accent' : 'text-muted-foreground'}`} />
                                </button>
                              ))}
                            </div>
                            <Textarea
                              value={editingComment}
                              onChange={(e) => setEditingComment(e.target.value)}
                              placeholder="Edit your review..."
                              className="bg-background border-border text-sm"
                            />
                            <div className="flex gap-2">
                              <Button size="sm" disabled={submittingReview} onClick={() => saveReview(review.id)} className="plasma-button text-primary-foreground">
                                {submittingReview ? 'Saving...' : 'Save'}
                              </Button>
                              <Button size="sm" variant="outline" onClick={() => setEditingReviewId(null)}>Cancel</Button>
                            </div>
                          </div>
                        ) : (
                          review.comment && <p className="text-sm text-muted-foreground mt-1">{review.comment}</p>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Messages Modal */}
      <MessagesModal
        isOpen={showMessagesModal}
        onClose={() => setShowMessagesModal(false)}
        currentUser={user ? { id: user.id, fullName: user.user_metadata?.full_name || 'User' } : null}
      />

      {dbActivity && (
        <AddActivityModal
          isOpen={showEditModal}
          onClose={() => setShowEditModal(false)}
          onActivityAdded={() => fetchActivity()}
          activityToEdit={{
            id: dbActivity.id,
            title: dbActivity.title,
            description: dbActivity.description,
            category: dbActivity.category,
            date: dbActivity.date,
            time: dbActivity.time,
            venue: dbActivity.venue,
            max_participants: dbActivity.max_participants,
            requirements: dbActivity.requirements,
            organizer_type: dbActivity.organizer_type,
            group_name: dbActivity.group_name,
            photo_url: dbActivity.photo_url,
            deadline: dbActivity.deadline,
            ends_at: dbActivity.ends_at,
            resource_links: dbActivity.resource_links,
            registration_url: dbActivity.registration_url,
            approval_club_id: dbActivity.approval_club_id,
            requested_club_reviewer_id: dbActivity.requested_club_reviewer_id,
            chat_name: dbActivity.chat_name,
            chat_club_id: dbActivity.chat_club_id,
            requested_reviewer_id: dbActivity.requested_reviewer_id,
          }}
        />
      )}

      <AlertDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this activity?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove "{activity.title}" and its reviews. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={deleteActivity} disabled={deleting} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {deleting ? 'Deleting...' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default ActivityDetail;
