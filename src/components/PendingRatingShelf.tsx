import React, { useState } from 'react';
import { useData } from '../contexts/DataContext';
import { Star, Sparkles, X } from 'lucide-react';
import { hapticFeedback } from '../utils/haptics';
import { toast } from 'sonner';

export function PendingRatingShelf() {
  const { movies, profiles, updateMovie } = useData();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);

  // Find the most recent watched movie
  const recentWatched = React.useMemo(() => {
    const watched = movies.filter(m => m.status === 'watched' && m.date && m.date !== 'Unknown');
    if (watched.length === 0) return null;
    return watched.sort((a, b) => (b.date || '').localeCompare(a.date || ''))[0];
  }, [movies]);

  if (!recentWatched) return null;

  // Check if user dismissed this specific movie
  const dismissedKey = `dismissed_rating_${recentWatched.id}`;
  if (isDismissed || localStorage.getItem(dismissedKey) === 'true') {
    return null;
  }

  // Check if any profiles are missing ratings
  const currentRatings = recentWatched.ratings || {};
  const unratedProfiles = profiles.filter(p => !currentRatings[p.id] || currentRatings[p.id] === 0);

  // If everyone has rated this movie, no pending shelf needed!
  if (unratedProfiles.length === 0) return null;

  const handleRate = async (profileId: string, stars: number) => {
    try {
      hapticFeedback.medium();
      setIsSubmitting(true);
      const updatedRatings = {
        ...currentRatings,
        [profileId]: stars
      };
      await updateMovie(recentWatched.id, {
        ratings: updatedRatings
      });
      const profileName = profiles.find(p => p.id === profileId)?.name || 'Family';
      toast.success(`${profileName} gave ${stars} star${stars > 1 ? 's' : ''}!`);
    } catch (e) {
      toast.error('Failed to save rating');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative w-full max-w-6xl mx-auto p-3 sm:p-3.5 bg-gradient-to-r from-amber-500/10 via-theme-surface to-amber-500/5 rounded-2xl border border-amber-500/30 shadow-sm">
      {/* Top right close button */}
      <button
        onClick={() => {
          hapticFeedback.light();
          localStorage.setItem(dismissedKey, 'true');
          setIsDismissed(true);
        }}
        className="absolute top-2.5 right-2.5 p-1.5 rounded-lg text-theme-muted hover:text-theme-text hover:bg-theme-base/80 transition-colors z-10"
        title="Dismiss rating banner"
      >
        <X size={14} />
      </button>

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-3 pr-7 lg:pr-8">
        <div className="flex items-center gap-3">
          {recentWatched.poster_url ? (
            <img 
              src={recentWatched.poster_url} 
              alt={recentWatched.title} 
              className="w-10 h-14 object-cover rounded-lg shadow-sm shrink-0" 
            />
          ) : (
            <div className="w-10 h-14 bg-amber-500/20 rounded-lg flex items-center justify-center shrink-0">
              <Star size={18} className="text-amber-400" />
            </div>
          )}
          <div>
            <div className="flex items-center gap-1.5">
              <Sparkles size={12} className="text-amber-400" />
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-500">
                Rate Recent Movie Night
              </span>
            </div>
            <h3 className="text-sm font-black text-theme-text line-clamp-1">
              {recentWatched.title}
            </h3>
            <p className="text-[10px] text-theme-muted">
              Tap stars to log family ratings
            </p>
          </div>
        </div>

        {/* Member Star Selectors: Neat 2x2 grid on mobile, inline wrap on desktop */}
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5 sm:gap-2 w-full lg:w-auto">
          {profiles.map(p => {
            const score = currentRatings[p.id] || 0;
            return (
              <div 
                key={p.id} 
                className="flex items-center justify-between sm:justify-start gap-1 px-2 py-1 rounded-xl bg-theme-base/80 border border-theme-border/60 shadow-sm"
              >
                <span 
                  className="w-1.5 h-1.5 rounded-full mr-1 shrink-0" 
                  style={{ backgroundColor: p.color }} 
                />
                <span 
                  className="text-[9px] font-black uppercase tracking-wider mr-1"
                  style={{ color: p.color }}
                >
                  {p.name}:
                </span>
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map(star => {
                    const filled = score >= star;
                    return (
                      <button
                        key={star}
                        disabled={isSubmitting}
                        onClick={() => handleRate(p.id, score === star ? 0 : star)}
                        className="p-1 hover:scale-125 active:scale-95 transition-all text-amber-400/30 hover:text-amber-400 touch-manipulation"
                        title={`Rate ${star} star${star > 1 ? 's' : ''}`}
                      >
                        <Star 
                          size={13} 
                          className={filled ? 'text-amber-400 fill-amber-400' : 'currentColor'} 
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
