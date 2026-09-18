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
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.9 }}
      whileHover={{ y: -8 }}
      onClick={() => {
        hapticFeedback.light();
        navigate(`/movie/${movie.id}`);
      }}
      className={`relative group bg-theme-surface rounded-2xl overflow-hidden border border-theme-border shadow-md transition-all duration-500 hover:shadow-2xl hover:border-theme-primary/30 flex flex-col cursor-pointer ${theme === 'modern-pinnacle' ? 'rounded-3xl border-white/10 bg-white/[0.02]' : ''
        } ${theme === 'modern-luminous' ? 'rounded-3xl border-black/5 bg-black/[0.02]' : ''} ${theme === 'vintage-ticket' ? 'rounded-xl overflow-visible' : ''
        }`}
      data-testid="movie-card"
    >
      <Link to={`/movie/${movie.id}`} onClick={(e) => e.stopPropagation()} className="block relative group/poster">
        {movie.poster_url && movie.poster_url.trim() !== '' && !imageError ? (
          <div className="relative aspect-[2/3] w-full overflow-hidden bg-theme-surface">
            {/* Shimmer skeleton — always reserves space, fades out when image loads */}
            {!loaded && (
              <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-theme-surface via-theme-border/20 to-theme-surface" />
            )}
            <img
              src={movie.poster_url.startsWith('http') ? movie.poster_url : `https://image.tmdb.org/t/p/w500${movie.poster_url}`}
              alt={movie.title}
              className={`w-full h-full object-cover transition-all duration-700 group-hover:scale-110 ${loaded ? 'opacity-100' : 'opacity-0'}`}
              referrerPolicy="no-referrer"
              onLoad={() => setLoaded(true)}
              onError={() => setImageError(true)}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-60" />

            {/* Hover Actions: Play Trailer Overlay */}
            <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover/poster:opacity-100 transition-opacity bg-black/50 backdrop-blur-[2px] z-30">
              {movie.trailerKey ? (
                <button
                  type="button"
                  onClick={(e) => { 
                    e.preventDefault(); 
                    e.stopPropagation(); 
                    hapticFeedback.medium(); 
                    openTrailer(movie); 
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-red-600/90 hover:bg-red-600 text-white rounded-full font-black text-[10px] uppercase tracking-wider shadow-2xl transition-all transform hover:scale-105 active:scale-95"
                  title="Watch Trailer"
                >
                  <Youtube size={14} className="fill-current" />
                  <span>Trailer</span>
                </button>
              ) : (
                <div className="bg-white/90 text-black p-2.5 rounded-full shadow-2xl transform scale-75 group-hover/poster:scale-100 transition-transform duration-300">
                  <ExternalLink size={18} />
                </div>
              )}
            </div>

            {/* Top Right Actions / Rating */}
            <div className="absolute top-2 right-2 z-40 flex flex-col items-end gap-1.5 text-white">
              {movie.status === 'wishlist' && !isCouchMode && (
                <button
                  onClick={(e) => { e.preventDefault(); e.stopPropagation(); hapticFeedback.medium(); removeMovie(movie.id); }}
                  className="p-1.5 bg-black/60 hover:bg-red-600 text-white/70 hover:text-white rounded-full transition-all shadow-lg opacity-0 group-hover:opacity-100"
                  title="Remove from queue"
                >
                  <Trash2 size={12} />
                </button>
              )}

              {movie.status === 'watched' && Number(familyRating) > 0 && (
                <div className="bg-black/70 backdrop-blur-md text-white border border-white/20 px-2 py-0.5 rounded-lg flex items-center gap-1 shadow-xl">
                  <Star 
                    size={10} 
                    className="text-amber-400" 
                    fill={Number(familyRating) % 1 !== 0 ? 'url(#halfStarDetail)' : 'currentColor'} 
                  />
                  <span className="text-[10px] font-black uppercase tracking-tight">{familyRating}</span>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="aspect-[2/3] w-full bg-gradient-to-br from-theme-surface to-theme-base flex items-center justify-center relative animate-pulse">
            <span className="text-theme-muted font-black text-[10px] opacity-30 uppercase tracking-widest px-4 text-center">
              {movie.title}
            </span>
          </div>
        )}
      </Link>

      <div className="p-2.5 md:p-3 flex-1 flex flex-col justify-between relative z-10">
        <div className="flex flex-col gap-1">
          <Link to={`/movie/${movie.id}`} onClick={(e) => e.stopPropagation()} className="hover:underline">
            <h3 className={`text-xs md:text-sm font-black leading-snug text-theme-text group-hover:text-theme-primary transition-colors line-clamp-2 ${theme === 'vintage-ticket' ? 'font-serif italic text-sm' : ''
              } ${isCouchMode ? 'text-2xl' : ''}`}>
              {movie.title}
            </h3>
          </Link>
        </div>

        <div className="flex items-center justify-between gap-1.5 mt-2 pt-1 border-t border-theme-border/30">
          <span 
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-black uppercase text-[8px] md:text-[9px] tracking-wider ${isCouchMode ? 'text-lg' : ''}`} 
            style={{ 
              backgroundColor: `${pickerColor}15`, 
              color: pickerColor,
              border: `1px solid ${pickerColor}30` 
            }}
          >
            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: pickerColor }} />
            {pickerName}
          </span>
          
          <span className={`text-theme-muted font-mono uppercase tracking-widest text-[8px] md:text-[9px]`}>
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
