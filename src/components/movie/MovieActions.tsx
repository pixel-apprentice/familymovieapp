import React from 'react';
import { Youtube, Mail } from 'lucide-react';
import { Movie } from '../../contexts/DataContext';
import { useTheme, useThemeText } from '../../contexts/ThemeContext';
import { useTrailerModal } from '../../contexts/TrailerModalContext';
import { hapticFeedback } from '../../utils/haptics';

interface MovieActionsProps {
  movie: Movie;
  trailerUrl: string;
  isSending: boolean;
  handlePlexRequest: () => void;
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
        <button 
          onClick={handlePlexRequest}
          disabled={isSending}
          className="flex items-center justify-center gap-3 w-full py-4 bg-indigo-600 text-white rounded-2xl font-black uppercase text-xs tracking-widest hover:bg-indigo-700 transition-all shadow-lg disabled:opacity-50"
        >
          <Mail size={20} />
          {isSending ? 'Sending...' : 'Ask Dad to put this on Plex'}
        </button>
      )}

      {movie.status === 'wishlist' && (
        <button 
          onClick={() => markWatched()}
          className="w-full py-4 bg-theme-primary text-theme-base rounded-2xl font-black uppercase text-xs tracking-widest hover:opacity-90 transition-all shadow-lg"
        >
          {getThemeText('markAsWatched')}
        </button>
      )}

      <button 
        onClick={handleDelete}
        className="w-full py-4 bg-red-600/10 text-red-500 border-2 border-red-500/20 rounded-2xl font-black uppercase text-xs tracking-widest hover:bg-red-600 hover:text-white transition-all shadow-lg"
      >
        {getThemeText('deleteMovie')}
      </button>
    </div>
  );
}
