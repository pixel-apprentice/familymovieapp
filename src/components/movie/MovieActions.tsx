import React from 'react';
import { Youtube, Popcorn, ExternalLink, Trash2 } from 'lucide-react';
import { Movie } from '../../contexts/DataContext';
import { useTheme, useThemeText } from '../../contexts/ThemeContext';
import { useTrailerModal } from '../../contexts/TrailerModalContext';
import { hapticFeedback } from '../../utils/haptics';

interface MovieActionsProps {
  movie: Movie;
  trailerUrl: string;
  isSending?: boolean;
  handlePlexRequest?: () => void;
  markWatched: () => void;
  handleDelete: () => void;
  couchState?: any;
  pushCouchState: (updates: any) => Promise<void>;
}

export function MovieActions({ 
  movie, 
  trailerUrl, 
  isSending, 
  handlePlexRequest, 
  markWatched, 
  handleDelete,
  couchState,
  pushCouchState
}: MovieActionsProps) {
  const { theme } = useTheme();
  const getThemeText = useThemeText();
  const { openTrailer } = useTrailerModal();
  
  const isTrailerPlayingOnTV = couchState?.activeTrailer === movie.trailerKey && movie.trailerKey;

  const handleTrailerAction = () => {
    hapticFeedback.medium();
    if (isTrailerPlayingOnTV) {
      pushCouchState({ activeTrailer: '' });
    } else {
      openTrailer(movie);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <button 
          type="button"
          onClick={handleTrailerAction}
          className={`flex items-center justify-center gap-3 w-full py-4 rounded-2xl font-black uppercase text-xs tracking-widest transition-all shadow-lg ${
            isTrailerPlayingOnTV 
              ? 'bg-red-500 hover:bg-red-600 text-white animate-pulse' 
              : 'bg-red-600 hover:bg-red-700 text-white'
          }`}
        >
          <Youtube size={20} />
          {isTrailerPlayingOnTV ? 'Stop TV Trailer' : 'Watch Trailer'}
        </button>

        {movie.status === 'wishlist' && (
          <a 
            href={
              movie.tmdbId
                ? `https://requests.guiditta.net/movie/${movie.tmdbId}`
                : `https://requests.guiditta.net/search?query=${encodeURIComponent(movie.title)}`
            }
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => hapticFeedback.medium()}
            className="flex items-center justify-center gap-2.5 w-full py-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-black uppercase text-xs tracking-widest transition-all shadow-lg text-center"
            title={`Request ${movie.title} on requests.guiditta.net`}
          >
            <Popcorn size={18} />
            <span>Request on requests.guiditta.net</span>
            <ExternalLink size={13} className="opacity-70 shrink-0" />
          </a>
        )}

        {movie.status === 'wishlist' && (
          <button 
            onClick={() => markWatched()}
            className="w-full py-4 bg-theme-primary text-theme-base rounded-2xl font-black uppercase text-xs tracking-widest hover:opacity-90 transition-all shadow-lg sm:col-span-2"
          >
            {getThemeText('markAsWatched')}
          </button>
        )}
      </div>

      <div className="flex justify-center pt-1">
        <button 
          onClick={handleDelete}
          className="flex items-center gap-2 px-4 py-2 text-red-400/60 hover:text-red-400 hover:bg-red-500/10 rounded-xl text-[11px] font-bold uppercase tracking-wider transition-all"
        >
          <Trash2 size={13} />
          {getThemeText('deleteMovie')}
        </button>
      </div>
    </div>
  );
}
