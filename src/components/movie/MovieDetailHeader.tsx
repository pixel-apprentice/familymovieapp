import React from 'react';
import { Movie, FamilyProfile } from '../../types/movie';
import { motion } from 'motion/react';
import { RefreshCw, Edit2, Star, RotateCcw, X } from 'lucide-react';
import { MovieEditForm } from './MovieEditForm';
import { getPosterUrl, getWatchHistory } from '../../constants/movies';

interface MovieDetailHeaderProps {
  movie: Movie;
  isEditing: boolean;
  editForm: { date: string; status: 'wishlist' | 'watched'; pickedBy: string };
  setEditForm: (form: MovieDetailHeaderProps['editForm']) => void;
  profiles: FamilyProfile[];
  handleSave: () => Promise<void>;
  setIsEditing: (val: boolean) => void;
  handleRefreshMetadata: () => Promise<void>;
  isRefreshing: boolean;
  generateWatchPartyPack: () => Promise<void>;
  isGeneratingPack: boolean;
  Sparkles: React.ElementType;
  onRemoveWatchDate?: (date: string) => Promise<void>;
}

export function MovieDetailHeader({
  movie,
  isEditing,
  editForm,
  setEditForm,
  profiles,
  handleSave,
  setIsEditing,
  handleRefreshMetadata,
  isRefreshing,
  generateWatchPartyPack,
  isGeneratingPack,
  Sparkles,
  onRemoveWatchDate
}: MovieDetailHeaderProps) {
  const pickedByProfile = profiles.find(p => p.id === movie.pickedBy);
  const watchHistory = getWatchHistory(movie);

  const avgRating = (() => {
    const values = Object.values(movie.ratings || {}).filter((r): r is number => typeof r === 'number' && r > 0);
    return values.length > 0
      ? (values.reduce((a, b) => a + b, 0) / values.length).toFixed(1)
      : null;
  })();

  return (
    <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] gap-8">
      {/* Poster Section with Ambient Glow */}
      <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} className="space-y-6 flex flex-col items-center md:items-start relative">
        <div 
          className="absolute inset-0 w-full h-full max-w-[260px] blur-3xl opacity-25 -z-10 rounded-full pointer-events-none scale-110"
          style={{ backgroundColor: pickedByProfile?.color || 'currentColor' }}
        />
        <div className="aspect-[2/3] w-[50%] md:w-full max-h-[75vh] rounded-2xl overflow-hidden border border-theme-border shadow-xl relative group flex items-center justify-center">
          {movie.poster_url ? (
            <img 
              src={getPosterUrl(movie.poster_url)} 
              alt={movie.title} 
              className="w-full h-full object-cover" 
              referrerPolicy="no-referrer" 
              onError={(e) => { e.currentTarget.style.display = 'none'; e.currentTarget.nextElementSibling?.classList.remove('hidden'); }} 
            />
          ) : null}
          <div className={`w-full h-full bg-theme-surface flex flex-col items-center justify-center p-4 text-center ${movie.poster_url ? 'hidden' : ''}`}>
            <span className="text-theme-muted font-black uppercase tracking-widest opacity-20 text-sm">{movie.title}</span>
            <button 
              onClick={handleRefreshMetadata} 
              disabled={isRefreshing} 
              className="mt-4 p-2 text-theme-primary hover:bg-theme-primary/10 rounded-full transition-colors"
            >
              <RefreshCw size={20} className={isRefreshing ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>
      </motion.div>

      {/* Content Section */}
      <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-4">
        <div className="space-y-4">
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-black tracking-tighter text-theme-text leading-tight">{movie.title}</h1>
          <div className="flex flex-wrap gap-2 items-center">
            {isEditing ? (
              <MovieEditForm 
                editForm={editForm} 
                setEditForm={setEditForm} 
                profiles={profiles} 
                handleSave={handleSave} 
                setIsEditing={setIsEditing} 
              />
            ) : (
              <>
                <button 
                  onClick={generateWatchPartyPack} 
                  disabled={isGeneratingPack} 
                  className="group flex items-center gap-2 px-3 py-1.5 rounded-xl bg-theme-primary text-theme-base font-black uppercase text-[10px] tracking-widest hover:scale-105 transition-all shadow-lg shadow-theme-primary/20 disabled:opacity-50"
                >
                  <Sparkles size={14} className={isGeneratingPack ? 'animate-spin' : 'group-hover:rotate-12 transition-transform'} />
                  {isGeneratingPack ? 'Thinking...' : 'Party Pack'}
                </button>
                {(movie.releaseYear || (movie.date && movie.date !== 'Unknown')) && (
                  <span className="text-xs font-mono text-theme-muted px-1">
                    {movie.releaseYear || (movie.date && movie.date !== 'Unknown' ? movie.date.split('-')[0] : '')}
                  </span>
                )}
                <span 
                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-black uppercase tracking-wider" 
                  style={{ 
                    backgroundColor: `${pickedByProfile?.color || 'currentColor'}15`, 
                    color: pickedByProfile?.color || 'inherit',
                    border: `1px solid ${pickedByProfile?.color || 'currentColor'}30` 
                  }}
                >
                  <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: pickedByProfile?.color || 'currentColor' }} />
                  {pickedByProfile?.name || movie.pickedBy}
                </span>
                <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md border transition-all ${
                  movie.status === 'watched' 
                    ? 'border-emerald-500/40 text-emerald-400 bg-emerald-500/10' 
                    : 'border-amber-500/40 text-amber-400 bg-amber-500/10'
                }`}>
                  {movie.status === 'watched' ? 'Watched' : 'In Queue'}
                </span>

                {watchHistory.length > 1 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black uppercase text-sky-400 bg-sky-500/10 border border-sky-500/30">
                    <RotateCcw size={10} />
                    {watchHistory.length}× Watched
                  </span>
                )}

                {avgRating && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono font-bold text-amber-400 bg-amber-500/10 border border-amber-500/30">
                    <Star size={10} className="text-amber-400 fill-amber-400" />
                    {avgRating} / 5
                  </span>
                )}

                <button 
                  onClick={() => setIsEditing(true)} 
                  className="ml-2 text-theme-muted hover:text-theme-primary transition-colors opacity-60 hover:opacity-100"
                  title="Edit movie"
                >
                  <Edit2 size={13} />
                </button>
              </>
            )}
          </div>
          {movie.summary && <p className="text-sm text-theme-muted leading-relaxed mt-2 max-w-2xl">{movie.summary}</p>}
          {movie.status === 'watched' && watchHistory.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[10px] font-black uppercase tracking-widest text-theme-muted mr-1">
                {watchHistory.length > 1 ? 'Watch Log:' : 'Watched:'}
              </span>
              {watchHistory.map((d, idx) => (
                <span
                  key={`${d}-${idx}`}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-theme-surface/70 border border-theme-border/60 text-[10px] font-mono text-theme-text"
                >
                  {d}
                  {isEditing && watchHistory.length > 1 && onRemoveWatchDate && (
                    <button
                      type="button"
                      onClick={() => onRemoveWatchDate(d)}
                      className="text-red-400 hover:text-red-300 ml-0.5"
                      title={`Remove watch date ${d}`}
                    >
                      <X size={10} />
                    </button>
                  )}
                </span>
              ))}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
