import React from 'react';
import { Movie, FamilyProfile } from '../../contexts/DataContext';
import { Star } from 'lucide-react';
import { hapticFeedback } from '../../utils/haptics';

interface MovieDetailRankingsProps {
  movie: Movie;
  profiles: FamilyProfile[];
  localRatings: Record<string, number>;
  handleRatingToggle: (profileId: string, star: number) => Promise<void>;
}

export function MovieDetailRankings({ movie, profiles, localRatings, handleRatingToggle }: MovieDetailRankingsProps) {
  return (
    <section className="bg-theme-surface/30 border border-theme-border rounded-3xl p-4 md:p-8 space-y-4 mt-4 relative">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-theme-primary shrink-0">
          <Star size={15} />
          <h2 className="text-xs font-black uppercase tracking-wider whitespace-nowrap">Family Rankings</h2>
        </div>
        <div className="text-[11px] text-theme-muted whitespace-nowrap">Tap again for ½★</div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        {profiles.map((profile) => (
          <div key={profile.id} className="bg-theme-base/40 backdrop-blur-md border border-theme-border/50 rounded-3xl px-6 py-5 flex items-center justify-between flex-row group/rank transition-all">
            <span className="text-[10px] md:text-xs font-black uppercase tracking-widest truncate profile-name" style={{ color: profile.color }}>
              {profile.name}
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <div className="flex items-center -space-x-1">
                {[1, 2, 3, 4, 5].map((s) => {
                   const currentRating = localRatings[profile.id] || 0;
                  const isFull = s <= currentRating;
                  const isHalf = s - 0.5 === currentRating;
                  
                  return (
                    <div key={s} className="relative flex items-center select-none h-10 w-7">
                      <button 
                        onClick={() => {
                          hapticFeedback.light();
                          handleRatingToggle(profile.id, s);
                        }} 
                        className="absolute inset-0 z-20 cursor-pointer" 
                      />
                      <Star 
                        size={24} 
                        className={`transition-all ${isFull || isHalf ? 'text-amber-400' : 'text-theme-muted opacity-10'}`} 
                        fill={isFull ? 'currentColor' : isHalf ? 'url(#halfStarDetail)' : 'none'} 
                      />
                    </div>
                  );
                })}
              </div>
              <span className="text-[10px] font-mono font-black text-theme-text w-6 text-right tabular-nums shrink-0">
                {localRatings[profile.id] > 0 ? localRatings[profile.id] : '—'}
              </span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
