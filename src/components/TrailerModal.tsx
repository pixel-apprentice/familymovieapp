import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, ExternalLink, Tv, Youtube } from 'lucide-react';
import { useTrailerModal } from '../contexts/TrailerModalContext';
import { useData } from '../contexts/DataContext';
import { hapticFeedback } from '../utils/haptics';

export function TrailerModal() {
  const { isOpen, activeTrailer, closeTrailer } = useTrailerModal();
  const { couchState, pushCouchState } = useData();

  // Close on Escape key press
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeTrailer();
      }
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
      // Prevent body scrolling while modal is active
      document.body.style.overflow = 'hidden';
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isOpen, closeTrailer]);

  if (!isOpen || !activeTrailer) return null;

  const trailerKey = activeTrailer.trailerKey;
  const youtubeUrl = trailerKey
    ? `https://www.youtube.com/watch?v=${trailerKey}`
    : `https://www.youtube.com/results?search_query=${encodeURIComponent(activeTrailer.title + ' movie trailer')}`;

  const isPlayingOnTV = !!(couchState?.activeTrailer && couchState.activeTrailer === trailerKey);

  const toggleTV = async () => {
    hapticFeedback.medium();
    if (!trailerKey) return;
    if (isPlayingOnTV) {
      await pushCouchState({ activeTrailer: '' });
    } else {
      await pushCouchState({ activeTrailer: trailerKey });
    }
  };

  const yearDisplay = activeTrailer.releaseYear || (activeTrailer.date && activeTrailer.date !== 'Unknown' ? activeTrailer.date.split('-')[0] : '');

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-6 md:p-10 pt-safe pb-safe pl-safe pr-safe">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={() => {
            hapticFeedback.light();
            closeTrailer();
          }}
          className="absolute inset-0 bg-black/85 backdrop-blur-md"
        />

        {/* Modal Window */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="relative w-full max-w-4xl bg-stone-950 border border-white/10 rounded-2xl md:rounded-3xl shadow-2xl overflow-hidden flex flex-col z-10"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header Bar */}
          <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-white/10 bg-white/[0.02]">
            <div className="flex items-center gap-2.5 min-w-0 pr-4">
              <div className="w-7 h-7 rounded-lg bg-red-600/20 text-red-500 flex items-center justify-center shrink-0">
                <Youtube size={16} className="fill-current" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-black text-white truncate leading-tight">
                  {activeTrailer.title}
                </h3>
                {yearDisplay && (
                  <span className="text-[10px] text-white/50 font-mono">
                    {yearDisplay} • Official Trailer
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {/* Optional Couch TV Toggle */}
              {trailerKey && pushCouchState && (
                <button
                  onClick={toggleTV}
                  type="button"
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all ${
                    isPlayingOnTV
                      ? 'bg-red-500 text-white animate-pulse'
                      : 'bg-white/10 hover:bg-white/20 text-white/80 hover:text-white'
                  }`}
                  title={isPlayingOnTV ? 'Stop TV trailer' : 'Beam to TV'}
                >
                  <Tv size={13} />
                  <span className="hidden sm:inline">{isPlayingOnTV ? 'Stop TV' : 'Watch on TV'}</span>
                </button>
              )}

              {/* Open in YouTube (fallback/external link) */}
              <a
                href={youtubeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="p-2 rounded-xl text-white/60 hover:text-white hover:bg-white/10 transition-colors"
                title="Open on YouTube"
              >
                <ExternalLink size={16} />
              </a>

              {/* Close Button */}
              <button
                onClick={() => {
                  hapticFeedback.light();
                  closeTrailer();
                }}
                className="p-2 rounded-xl text-white/60 hover:text-white hover:bg-white/10 transition-colors"
                title="Close trailer (Esc)"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Video Container (16:9) */}
          <div className="relative w-full aspect-video bg-black flex items-center justify-center">
            {trailerKey ? (
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${trailerKey}?autoplay=1&rel=0&modestbranding=1`}
                title={`${activeTrailer.title} Trailer`}
                className="w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            ) : (
              <div className="flex flex-col items-center justify-center p-8 text-center gap-3">
                <Youtube size={48} className="text-white/30" />
                <p className="text-white/80 font-bold text-sm">
                  No direct video embed found for this movie.
                </p>
                <a
                  href={youtubeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-black uppercase tracking-wider transition-colors"
                >
                  <ExternalLink size={14} /> Search on YouTube
                </a>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
