import React, { useState } from 'react';
import { useData } from '../contexts/DataContext';
import { Star, Sparkles, X, ChevronDown } from 'lucide-react';
import { hapticFeedback } from '../utils/haptics';
import { toast } from 'sonner';

export function PendingRatingShelf() {
  const { movies, profiles, updateMovie } = useData();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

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
    <div className="w-full max-w-6xl mx-auto px-3 py-2 bg-gradient-to-r from-amber-500/10 via-theme-surface to-amber-500/5 rounded-2xl border border-amber-500/30 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            hapticFeedback.light();
            setIsExpanded(prev => !prev);
          }}
          aria-expanded={isExpanded}
          className="flex-1 flex items-center gap-2.5 text-left min-w-0"
        >
          {recentWatched.poster_url ? (
            <img 
              src={recentWatched.poster_url} 
              alt={recentWatched.title} 
              className="w-7 h-10 object-cover rounded-md shadow-sm shrink-0" 
            />
          ) : (
            <div className="w-7 h-10 bg-amber-500/20 rounded-md flex items-center justify-center shrink-0">
              <Star size={14} className="text-amber-400" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <Sparkles size={11} className="text-amber-400 shrink-0" />
              <span className="text-[11px] font-bold text-amber-400">
                Rate Recent Movie Night:
              </span>
              <span className="text-xs font-black text-theme-text truncate">
                {recentWatched.title}
              </span>
            </div>
            <p className="text-[11px] text-theme-muted truncate">
              {unratedProfiles.map(p => p.name).join(', ')} haven&apos;t rated yet
            </p>
          </div>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/30 text-[11px] font-bold shrink-0">
            <span>{isExpanded ? 'Hide' : 'Rate'}</span>
            <ChevronDown size={13} className={`transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            hapticFeedback.light();
            localStorage.setItem(dismissedKey, 'true');
            setIsDismissed(true);
          }}
          className="p-1.5 rounded-lg text-theme-muted hover:text-theme-text hover:bg-theme-base/80 transition-colors shrink-0"
          title="Dismiss rating banner"
          aria-label="Dismiss rating banner"
        >
          <X size={14} />
        </button>
      </div>

      {isExpanded && (
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5 sm:gap-2 w-full pt-2.5 mt-2 border-t border-amber-500/20">
          {profiles.map(p => {
            const score = currentRatings[p.id] || 0;
            return (
              <div 
                key={p.id} 
                className="flex items-center justify-between sm:justify-start gap-1 px-2.5 py-1.5 rounded-xl bg-theme-base/80 border border-theme-border/60 shadow-sm"
              >
                <span 
                  className="w-1.5 h-1.5 rounded-full mr-1 shrink-0" 
                  style={{ backgroundColor: p.color }} 
                />
                <span 
                  className="text-[11px] font-bold mr-1"
                  style={{ color: p.color }}
                >
                  {p.name}
                </span>
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map(star => {
                    const filled = score >= star;
                    return (
                      <button
                        key={star}
                        type="button"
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
      )}
    </div>
  );
}
