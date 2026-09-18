import React from 'react';
import { useData } from '../contexts/DataContext';
import { useTheme } from '../contexts/ThemeContext';
import { motion } from 'motion/react';
import { hapticFeedback } from '../utils/haptics';

export function CurrentTurn() {
  const { currentTurnIndex, skipTurn, setTurn, movies, profiles } = useData();
  const { theme } = useTheme();

  const currentProfile = profiles[currentTurnIndex];
  const currentPicker = currentProfile?.name || 'Family';
  const currentColor = currentProfile?.color || 'currentColor';

  // Find the last watched movie
  const lastWatched = movies.reduce((latest, current) => {
    if (current.status !== 'watched' || !current.date || current.date === 'Unknown') return latest;
    if (!latest || !latest.date) return current;
    return current.date > latest.date ? current : latest;
  }, null as typeof movies[0] | null);

  const daysAgo = lastWatched?.date ? Math.floor((new Date().getTime() - new Date(lastWatched.date).getTime()) / (1000 * 3600 * 24)) : null;

  return (
    <div className="w-full max-w-6xl mx-auto flex items-center justify-between gap-2 px-3 sm:px-4 py-1.5 sm:py-2 bg-theme-surface/50 backdrop-blur-md rounded-xl sm:rounded-2xl border border-theme-border/40 text-xs">
      {/* Left: Active picker notification & Days ago */}
      <div className="flex items-center gap-2 min-w-0">
        <span className="w-2 h-2 rounded-full animate-pulse shrink-0" style={{ backgroundColor: currentColor }} />
        <span className="text-[11px] font-medium text-theme-muted hidden sm:inline shrink-0">
          Next Turn:
        </span>
        <span 
          className="text-[11px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md shrink-0 truncate" 
          style={{ backgroundColor: `${currentColor}15`, color: currentColor, border: `1px solid ${currentColor}30` }}
        >
          {currentPicker}'s Turn
        </span>

        {lastWatched && (
          <span className="hidden md:inline text-[10px] text-theme-muted/60 font-mono truncate">
            (Last: {profiles.find(p => p.id === lastWatched.pickedBy)?.name || lastWatched.pickedBy} {daysAgo === 0 ? 'today' : `${daysAgo}d ago`})
          </span>
        )}
      </div>

      {/* Right: Compact member dots & Skip */}
      <div className="flex items-center gap-1.5 shrink-0">
        <div className="flex items-center gap-1 bg-theme-base/40 p-0.5 sm:p-1 rounded-lg sm:rounded-xl border border-theme-border/40">
          {profiles.map((profile, index) => {
            const isActive = index === currentTurnIndex;
            return (
              <button
                key={profile.id}
                onClick={() => { hapticFeedback.light(); setTurn(index); }}
                title={`Pass turn to ${profile.name}`}
                className={`w-5 h-5 sm:w-6 sm:h-6 rounded-md sm:rounded-lg text-[10px] font-black transition-all flex items-center justify-center ${
                  isActive
                    ? 'text-white shadow-sm scale-105'
                    : 'text-theme-muted hover:text-theme-text hover:bg-theme-surface/80 opacity-60'
                }`}
                style={isActive ? { backgroundColor: profile.color } : {}}
              >
                {profile.name[0]}
              </button>
            );
          })}
        </div>

        <button
          onClick={() => { hapticFeedback.medium(); skipTurn(); }}
          className="text-[10px] font-black uppercase tracking-wider text-theme-muted hover:text-theme-primary px-2 py-1 rounded-lg hover:bg-theme-base/80 transition-all shrink-0"
          title="Pass turn to next member"
        >
          Skip →
        </button>
      </div>
    </div>
  );
}



