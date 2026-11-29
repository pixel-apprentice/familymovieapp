import React, { useState } from 'react';
import { Youtube, Popcorn, ExternalLink, Trash2, RotateCcw, Calendar } from 'lucide-react';
import { Movie } from '../../contexts/DataContext';
import { useThemeText } from '../../contexts/ThemeContext';
import { useTrailerModal } from '../../contexts/TrailerModalContext';
import { hapticFeedback } from '../../utils/haptics';

interface MovieActionsProps {
  movie: Movie;
  trailerUrl: string;
  isSending?: boolean;
  handlePlexRequest?: () => void;
  markWatched: () => void;
  recordRewatch?: (date?: string) => Promise<void>;
  handleDelete: () => void;
}

export function MovieActions({ 
  movie, 
  markWatched, 
  recordRewatch,
  handleDelete 
}: MovieActionsProps) {
  const getThemeText = useThemeText();
  const { openTrailer } = useTrailerModal();
  const [showCustomDate, setShowCustomDate] = useState(false);
  const [customDate, setCustomDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [isRecording, setIsRecording] = useState(false);

  const handleTrailerAction = () => {
    hapticFeedback.medium();
    openTrailer(movie);
  };

  const handleRewatch = async (date?: string) => {
    if (!recordRewatch || isRecording) return;
    hapticFeedback.medium();
    setIsRecording(true);
    try {
      await recordRewatch(date);
      setShowCustomDate(false);
    } finally {
      setIsRecording(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <button 
          type="button"
          onClick={handleTrailerAction}
          className="flex items-center justify-center gap-3 w-full py-4 rounded-2xl font-black uppercase text-xs tracking-widest transition-all shadow-lg bg-red-600 hover:bg-red-700 text-white"
        >
          <Youtube size={20} />
          <span>Watch Trailer</span>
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

        {movie.status === 'watched' && recordRewatch && (
          <div className="flex flex-col gap-2 w-full">
            <div className="flex gap-2">
              <button
                type="button"
                disabled={isRecording}
                onClick={() => handleRewatch()}
                className="flex-1 flex items-center justify-center gap-2.5 py-4 px-4 bg-theme-primary text-theme-base rounded-2xl font-black uppercase text-xs tracking-widest hover:opacity-90 transition-all shadow-lg disabled:opacity-50"
              >
                <RotateCcw size={16} />
                <span>{isRecording ? 'Recording...' : 'Record Rewatch'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  hapticFeedback.light();
                  setShowCustomDate(prev => !prev);
                }}
                className="px-4 py-4 bg-theme-surface border border-theme-border text-theme-muted hover:text-theme-text hover:border-theme-primary/50 rounded-2xl transition-all shadow-sm"
                title="Record rewatch for another date"
              >
                <Calendar size={16} />
              </button>
            </div>
            {showCustomDate && (
              <div className="flex items-center gap-2 p-2.5 bg-theme-surface/80 border border-theme-border rounded-xl">
                <input
                  type="date"
                  value={customDate}
                  max={new Date().toISOString().split('T')[0]}
                  onChange={(e) => setCustomDate(e.target.value)}
                  className="flex-1 bg-theme-base border border-theme-border rounded-lg px-3 py-2 text-xs font-mono text-theme-text focus:outline-none focus:border-theme-primary"
                />
                <button
                  type="button"
                  disabled={!customDate || isRecording}
                  onClick={() => handleRewatch(customDate)}
                  className="px-3.5 py-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg text-[10px] font-black uppercase tracking-wider transition-all disabled:opacity-50"
                >
                  Save Date
                </button>
              </div>
            )}
          </div>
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
