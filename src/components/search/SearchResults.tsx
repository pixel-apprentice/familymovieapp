import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { TMDBMovie } from '../../services/tmdb';
import { hapticFeedback } from '../../utils/haptics';
import { useTheme } from '../../contexts/ThemeContext';
import { FamilyProfile } from '../../types/movie';
import { toast } from 'sonner';

interface SearchResultsProps {
  results: TMDBMovie[];
  setResults: (results: TMDBMovie[]) => void;
  handleAdd: (movie: TMDBMovie) => void;
  handleQuickAdd: (movie: TMDBMovie, targetPickerId?: string) => void;
  profiles?: FamilyProfile[];
}

export function SearchResults({ results, setResults, handleAdd, handleQuickAdd, profiles = [] }: SearchResultsProps) {
  const { theme } = useTheme();
  if (results.length === 0) return null;

  return (
    <AnimatePresence mode="popLayout">
      <div className="space-y-4 pt-2">
        <div className="flex justify-between items-center px-1">
          <span className="text-[10px] font-black uppercase tracking-widest text-theme-muted">
            {results.length} Movies Found
          </span>
          <button
            onClick={() => { hapticFeedback.light(); setResults([]); }}
            className="text-[10px] font-black uppercase tracking-widest text-theme-primary hover:text-theme-accent transition-colors"
          >
            Clear Results
          </button>
        </div>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[55vh] overflow-y-auto pr-2 custom-scrollbar"
        >
          {results.map((movie, idx) => (
            <motion.div
              key={movie.id}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: idx * 0.04 }}
              onClick={() => {
                if (movie.isExisting) {
                  toast.info(`"${movie.title}" is already in your library!`);
                  return;
                }
                hapticFeedback.light();
                handleAdd(movie);
              }}
              className={`flex gap-3 p-3 bg-theme-base/90 rounded-2xl border transition-all group relative cursor-pointer ${
                movie.isExisting ? 'grayscale-[0.6] opacity-75 border-theme-border/40' : 'border-theme-border/60 hover:border-theme-primary/60 shadow-sm'
              }`}
            >
              {movie.isExisting && (
                <div className="absolute top-2 right-2 px-2 py-0.5 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-full text-[8px] font-black uppercase tracking-wider z-10">
                  In Library
                </div>
              )}
              {movie.poster_path ? (
                <img 
                  src={`https://image.tmdb.org/t/p/w200${movie.poster_path}`} 
                  alt={movie.title} 
                  className="w-14 h-20 object-cover rounded-xl shadow-md group-hover:scale-105 transition-transform shrink-0" 
                  referrerPolicy="no-referrer" 
                />
              ) : (
                <div className="w-14 h-20 bg-theme-surface rounded-xl flex items-center justify-center border border-theme-border shrink-0">
                  <span className="text-[8px] text-theme-muted uppercase font-black">No Poster</span>
                </div>
              )}
              <div className="flex-1 flex flex-col py-0.5 min-w-0 justify-between">
                <div>
                  <h4 className="font-black text-xs leading-snug mb-0.5 line-clamp-2 text-theme-text group-hover:text-theme-primary transition-colors">
                    {movie.title}
                  </h4>
                  <span className="text-[9px] text-theme-muted font-mono">
                    {movie.release_date?.split('-')[0]}
                  </span>
                  {movie.reason && (
                    <p className="text-[9px] text-theme-muted italic line-clamp-2 leading-tight mt-1">
                      {movie.reason}
                    </p>
                  )}
                </div>

                {!movie.isExisting && (
                  <div className="mt-2 pt-1 border-t border-theme-border/30 flex items-center justify-between gap-1">
                    <span className="text-[8px] font-black uppercase tracking-wider text-theme-muted shrink-0">
                      Add to:
                    </span>
                    <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                      {profiles.map(p => (
                        <button
                          key={p.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleQuickAdd(movie, p.id);
                          }}
                          className="px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-wider transition-all hover:scale-105 active:scale-95 text-white shadow-sm"
                          style={{ backgroundColor: p.color }}
                          title={`Add for ${p.name}`}
                        >
                          +{p.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </AnimatePresence>
  );
}