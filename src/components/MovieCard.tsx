import React from 'react';
import { Movie, useData } from '../contexts/DataContext';
import { useTheme, useThemeText } from '../contexts/ThemeContext';
import { motion } from 'motion/react';
import { Trash2, Youtube, ExternalLink, Star } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { hapticFeedback } from '../utils/haptics';
import { isCouchModeEnabled } from '../utils/isCouchMode';
import { useTrailerModal } from '../contexts/TrailerModalContext';

interface MovieCardInnerProps {
  movie: Movie;
  markWatched: (id: string) => void;
  removeMovie: (id: string) => void;
  profiles: any[];
  theme: string;
  getThemeText: (key: string) => string;
  isCouchMode: boolean;
}

const MovieCardInner = React.memo(({ movie, markWatched, removeMovie, profiles, theme, getThemeText, isCouchMode }: MovieCardInnerProps) => {
  const navigate = useNavigate();
  const { openTrailer } = useTrailerModal();
  const [imageError, setImageError] = React.useState(false);
  const [loaded, setLoaded] = React.useState(false);

  const trailerUrl = movie.trailerKey
    ? `https://www.youtube.com/watch?v=${movie.trailerKey}`
    : `https://www.youtube.com/results?search_query=${encodeURIComponent(movie.title + ' movie trailer')}`;

  const profile = profiles.find(p => p.id === movie.pickedBy);
  const pickerColor = profile ? profile.color : 'currentColor';
  const pickerName = profile ? profile.name : movie.pickedBy;

  const calculateAverageRating = (ratings: Movie['ratings']) => {
    const values = Object.values(ratings).filter((r): r is number => typeof r === 'number' && r > 0);
    if (values.length === 0) return 0;
    return (values.reduce((a, b) => a + b, 0) / values.length).toFixed(1);
  };

  const familyRating = calculateAverageRating(movie.ratings);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.92 }}
      whileHover={isCouchMode ? {} : { y: -6, scale: 1.015 }}
      transition={{ type: 'spring', stiffness: 350, damping: 25 }}
      onClick={() => {
        hapticFeedback.light();
        navigate(`/movie/${movie.id}`);
      }}
      className={`relative group bg-theme-surface rounded-2xl md:rounded-3xl border border-theme-border/60 shadow-md transition-all duration-500 hover:shadow-2xl hover:border-theme-primary/40 flex flex-col cursor-pointer select-none ${
        theme === 'modern-pinnacle' ? 'border-white/10 bg-white/[0.03]' : ''
      } ${theme === 'modern-luminous' ? 'border-black/5 bg-black/[0.02]' : ''}`}
      data-testid="movie-card"
    >
      {/* Ambient Backlight Glow (themed to picker color) */}
      {!isCouchMode && (
        <div 
          className="absolute -inset-0.5 rounded-2xl md:rounded-3xl blur-xl opacity-0 group-hover:opacity-30 transition-opacity duration-500 pointer-events-none -z-10"
          style={{ backgroundColor: pickerColor }}
        />
      )}

      {/* Top Acrylic Specular Highlight */}
      <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent pointer-events-none z-20" />

      {/* Poster Section */}
      <Link to={`/movie/${movie.id}`} onClick={(e) => e.stopPropagation()} className="block relative group/poster overflow-hidden rounded-t-2xl md:rounded-t-3xl">
        {movie.poster_url && movie.poster_url.trim() !== '' && !imageError ? (
          <div className="relative aspect-[2/3] w-full overflow-hidden bg-theme-surface">
            {/* Shimmer skeleton */}
            {!loaded && (
              <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-theme-surface via-theme-border/30 to-theme-surface" />
            )}
            <img
              src={movie.poster_url.startsWith('http') ? movie.poster_url : `https://image.tmdb.org/t/p/w500${movie.poster_url}`}
              alt={movie.title}
              className={`w-full h-full object-cover transition-all duration-700 ease-out group-hover:scale-108 ${loaded ? 'opacity-100' : 'opacity-0'}`}
              referrerPolicy="no-referrer"
              onLoad={() => setLoaded(true)}
              onError={() => setImageError(true)}
            />
            {/* Bottom poster gradient vignette */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent opacity-70 group-hover:opacity-50 transition-opacity" />

            {/* Desktop Center Trailer Overlay */}
            <div className="absolute inset-0 hidden md:flex items-center justify-center opacity-0 group-hover/poster:opacity-100 transition-all duration-300 bg-black/45 backdrop-blur-[2px] z-30">
              {movie.trailerKey ? (
                <button
                  type="button"
                  onClick={(e) => { 
                    e.preventDefault(); 
                    e.stopPropagation(); 
                    hapticFeedback.medium(); 
                    openTrailer(movie); 
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 bg-red-600/90 hover:bg-red-600 text-white rounded-full font-black text-[10px] uppercase tracking-wider shadow-2xl transition-all transform hover:scale-105 active:scale-95 border border-red-400/30 backdrop-blur-sm"
                  title="Watch Trailer"
                >
                  <Youtube size={14} className="fill-current" />
                  <span>Trailer</span>
                </button>
              ) : (
                <div className="bg-white/90 text-black p-2.5 rounded-full shadow-2xl transform scale-75 group-hover/poster:scale-100 transition-transform duration-300">
                  <ExternalLink size={16} />
                </div>
              )}
            </div>

            {/* Mobile Instant 1-Tap Trailer Button (bottom right of poster) */}
            {movie.trailerKey && !isCouchMode && (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  hapticFeedback.medium();
                  openTrailer(movie);
                }}
                className="md:hidden absolute bottom-2 right-2 z-30 flex items-center justify-center w-7 h-7 rounded-full bg-red-600 text-white shadow-lg active:scale-90 transition-transform border border-white/20"
                title="Watch Trailer"
              >
                <Youtube size={13} className="fill-current" />
              </button>
            )}

            {/* Top Right Rating / Actions */}
            <div className="absolute top-2 right-2 z-40 flex flex-col items-end gap-1.5 text-white">
              {movie.status === 'wishlist' && !isCouchMode && (
                <button
                  onClick={(e) => { e.preventDefault(); e.stopPropagation(); hapticFeedback.medium(); removeMovie(movie.id); }}
                  className="p-1.5 bg-black/60 hover:bg-red-600 text-white/70 hover:text-white rounded-full transition-all shadow-lg opacity-0 group-hover:opacity-100 border border-white/10 backdrop-blur-sm"
                  title="Remove from queue"
                >
                  <Trash2 size={12} />
                </button>
              )}

              {movie.status === 'watched' && Number(familyRating) > 0 && (
                <div className="bg-black/60 backdrop-blur-md text-white border border-white/20 px-2 py-0.5 rounded-full flex items-center gap-1 shadow-xl">
                  <Star 
                    size={10} 
                    className="text-amber-400" 
                    fill={Number(familyRating) % 1 !== 0 ? 'url(#halfStarDetail)' : 'currentColor'} 
                  />
                  <span className="text-[10px] font-mono font-black">{familyRating}</span>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="aspect-[2/3] w-full bg-gradient-to-br from-theme-surface to-theme-base flex items-center justify-center relative">
            <span className="text-theme-muted font-black text-[10px] opacity-40 uppercase tracking-widest px-4 text-center">
              {movie.title}
            </span>
          </div>
        )}
      </Link>

      {/* Card Info Section */}
      <div className="p-2.5 sm:p-3 flex-1 flex flex-col justify-between relative z-10">
        <div>
          <Link to={`/movie/${movie.id}`} onClick={(e) => e.stopPropagation()}>
            <h3 className={`text-xs md:text-sm font-black leading-snug text-theme-text group-hover:text-theme-primary transition-colors line-clamp-2 ${
              isCouchMode ? 'text-2xl' : ''
            }`}>
              {movie.title}
            </h3>
          </Link>
        </div>

        <div className="flex items-center justify-between gap-1.5 mt-2.5 pt-2 border-t border-theme-border/30">
          <span 
            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md font-black uppercase text-[8px] md:text-[9px] tracking-wider ${isCouchMode ? 'text-lg' : ''}`} 
            style={{ 
              backgroundColor: `${pickerColor}15`, 
              color: pickerColor,
              border: `1px solid ${pickerColor}35` 
            }}
          >
            <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: pickerColor }} />
            <span className="truncate max-w-[80px]">{pickerName}</span>
          </span>
          
          <span className="text-theme-muted font-mono uppercase tracking-widest text-[8px] md:text-[9px] shrink-0">
            {movie.releaseYear || (movie.date && movie.date !== 'Unknown' ? movie.date.split('-')[0] : '')}
          </span>
        </div>
      </div>
    </motion.div>
  );
}, (prevProps, nextProps) => {
  return (
    prevProps.movie === nextProps.movie &&
    prevProps.theme === nextProps.theme &&
    prevProps.isCouchMode === nextProps.isCouchMode
  );
});

export const MovieCard: React.FC<{ movie: Movie }> = ({ movie }) => {
  const { markWatched, removeMovie, profiles } = useData();
  const { theme } = useTheme();
  const getThemeText = useThemeText();
  const location = useLocation();
  const isCouchMode = isCouchModeEnabled(location.search);

  return (
    <MovieCardInner 
      movie={movie} 
      markWatched={markWatched} 
      removeMovie={removeMovie} 
      profiles={profiles} 
      theme={theme} 
      getThemeText={getThemeText} 
      isCouchMode={isCouchMode} 
    />
  );
};
