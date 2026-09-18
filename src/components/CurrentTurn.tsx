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
    <div className="w-full max-w-4xl mx-auto flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 px-3.5 py-2 sm:px-4 sm:py-2.5 bg-theme-surface/70 backdrop-blur-md rounded-2xl border border-theme-border/60 shadow-sm text-sm">
      {/* Top on mobile / Left on desktop: Active picker notification & Skip */}
      <div className="flex items-center justify-between sm:justify-start gap-2 sm:gap-2.5 w-full sm:w-auto">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full animate-pulse shrink-0" style={{ backgroundColor: currentColor }} />
          <span className="text-xs font-medium text-theme-muted">
            Next Movie Night:
          </span>
          <span className="text-xs font-black uppercase tracking-wider px-2 py-0.5 rounded-md shrink-0" style={{ backgroundColor: `${currentColor}15`, color: currentColor, border: `1px solid ${currentColor}30` }}>
            {currentPicker}'s Turn
          </span>
        </div>

        {/* Skip Turn button on mobile */}
        <button
          onClick={() => { hapticFeedback.medium(); skipTurn(); }}
          className="sm:hidden text-[10px] font-black uppercase tracking-wider text-theme-muted hover:text-theme-primary px-2 py-1 rounded-lg hover:bg-theme-base/80 transition-all shrink-0"
          title="Pass to next person"
        >
          Skip →
        </button>

        {lastWatched && (
          <span className="hidden sm:inline text-[11px] text-theme-muted/70 font-mono">
            (Last: {profiles.find(p => p.id === lastWatched.pickedBy)?.name || lastWatched.pickedBy} {daysAgo === 0 ? 'today' : `${daysAgo}d ago`})
          </span>
        )}
      </div>

      {/* Bottom on mobile / Right on desktop: Quick member switcher & Skip */}
      <div className="flex items-center justify-center sm:justify-end gap-1.5 w-full sm:w-auto pt-1 sm:pt-0 border-t sm:border-t-0 border-theme-border/30">
        <div className="flex items-center gap-1 bg-theme-base/60 p-1 rounded-xl border border-theme-border/50 w-full sm:w-auto justify-around sm:justify-start">
          {profiles.map((profile, index) => {
            const isActive = index === currentTurnIndex;
            return (
              <button
                key={profile.id}
                onClick={() => { hapticFeedback.light(); setTurn(index); }}
                title={`Pass turn to ${profile.name}`}
                className={`flex-1 sm:flex-initial h-7 sm:w-7 rounded-lg text-xs font-black transition-all flex items-center justify-center ${
                  isActive
                    ? 'text-white shadow-md scale-105'
                    : 'text-theme-muted hover:text-theme-text hover:bg-theme-surface/80 opacity-70'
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
          className="hidden sm:inline-block text-[10px] font-black uppercase tracking-wider text-theme-muted hover:text-theme-primary px-2.5 py-1 rounded-lg hover:bg-theme-base/80 transition-all ml-1"
          title="Pass to next person"
        >
          Skip Turn →
        </button>
      </div>
    </div>
  );
}



