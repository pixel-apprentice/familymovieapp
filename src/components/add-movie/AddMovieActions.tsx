import React from 'react';
import { motion } from 'motion/react';
import { Popcorn, ExternalLink } from 'lucide-react';
import { useTheme } from '../../contexts/ThemeContext';
import { hapticFeedback } from '../../utils/haptics';

import { TMDBMovie } from '../../services/tmdb';

interface AddMovieActionsProps {
  movie?: TMDBMovie | null;
  isSendingPlex?: boolean;
  isSubmitting: boolean;
  handlePlexRequest?: () => void;
  requestUrl?: string;
}

export function AddMovieActions({ movie, isSendingPlex, isSubmitting, handlePlexRequest, requestUrl }: AddMovieActionsProps) {
  const { theme } = useTheme();
  const targetUrl = requestUrl || (movie?.id 
    ? `https://requests.guiditta.net/movie/${movie.id}` 
    : movie?.title 
      ? `https://requests.guiditta.net/search?query=${encodeURIComponent(movie.title)}`
      : 'https://requests.guiditta.net');
  return (
    <div className="p-6 border-t border-theme-border bg-theme-base/50 shrink-0 space-y-3">
      <motion.a 
        whileTap={{ scale: 0.95 }}
        href={targetUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => hapticFeedback.light()}
        className="w-full min-h-[44px] py-3 bg-indigo-600/10 text-indigo-400 border-2 border-indigo-500/20 rounded-xl font-black uppercase text-[10px] tracking-widest hover:bg-indigo-600 hover:text-white transition-all flex items-center justify-center gap-2 text-center"
        title="Open on requests.guiditta.net"
      >
        <Popcorn size={14} />
        <span>Request on requests.guiditta.net</span>
        <ExternalLink size={12} className="opacity-70 shrink-0" />
      </motion.a>
      <motion.button 
        whileTap={{ scale: 0.95 }}
        type="submit"
        form="add-movie-form"
        disabled={isSubmitting}
        className="w-full min-h-[44px] py-4 bg-theme-primary text-theme-base font-black rounded-xl uppercase text-xs tracking-widest hover:scale-[1.02] transition-transform disabled:opacity-50 disabled:hover:scale-100 shadow-lg"
      >
        {isSubmitting ? 'Adding...' : 
         theme === 'mooooovies' ? 'Add to Herd' :
         theme === 'drive-in' ? 'Add to Marquee' :
         theme === 'blockbuster' ? 'Reserve Tape' :
         theme === 'sci-fi-hologram' ? 'Save Log' :
         theme === 'golden-age' ? 'Cast Picture' :
         'Add Movie'}
      </motion.button>
    </div>
  );
}
