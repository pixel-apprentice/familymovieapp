import { motion, AnimatePresence } from 'motion/react';
import { Movie, useData } from '../../contexts/DataContext';
import { MovieCard } from '../MovieCard';
import { MovieListRow } from '../MovieListRow';
import { useThemeText } from '../../contexts/ThemeContext';
import { useTrailerModal } from '../../contexts/TrailerModalContext';
import { WandSparkles, Check, Youtube, Plus } from 'lucide-react';
import { hapticFeedback } from '../../utils/haptics';
import { toast } from 'sonner';

interface UpNextSectionProps {
  wishlistMovies: Movie[];
  pickRandom: () => void;
  randomMovie: Movie | null;
  setRandomMovie: (movie: Movie | null) => void;
  viewMode: 'grid' | 'list';
  onOpenAdd?: () => void;
}

export function UpNextSection({ wishlistMovies, pickRandom, randomMovie, setRandomMovie, viewMode, onOpenAdd }: UpNextSectionProps) {
  const getThemeText = useThemeText();
  const { markWatched, skipTurn, profiles, pushPulseEvent } = useData();
  const { openTrailer } = useTrailerModal();

  const handleWatchTonight = async (movie: Movie) => {
    try {
      hapticFeedback.success();
      await markWatched(movie.id);
      await skipTurn();
      const profile = profiles.find(p => p.id === movie.pickedBy);
      await pushPulseEvent({
        type: 'watched',
        target: 'all',
        userName: profile?.name || movie.pickedBy || 'Family',
        movieTitle: movie.title,
      });
      toast.success(`Marked "${movie.title}" as watched & advanced turn!`);
      setRandomMovie(null);
    } catch {
      toast.error('Failed to mark movie as watched');
    }
  };

  return (
    <section className="space-y-4">
      <AnimatePresence mode="popLayout">
        {randomMovie && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm"
            onClick={() => setRandomMovie(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 12 }}
              className="max-w-sm w-full"
              onClick={e => e.stopPropagation()}
            >
              <div className="bg-theme-surface p-5 rounded-3xl border border-theme-border shadow-2xl text-center space-y-4">
                <div className="flex items-center justify-center gap-2 text-theme-primary">
                  <WandSparkles size={16} />
                  <h3 className="text-xs font-black uppercase tracking-widest">
                    {getThemeText('randomPick')}
                  </h3>
                </div>

                <div className="max-w-[220px] mx-auto">
                  <MovieCard movie={randomMovie} />
                </div>

                <div className="flex flex-col gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleWatchTonight(randomMovie)}
                    className="w-full py-3 px-4 bg-emerald-500 hover:bg-emerald-600 text-white font-black rounded-xl text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-md transition-all"
                  >
                    <Check size={16} />
                    <span>Watch Tonight</span>
                  </button>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        hapticFeedback.light();
                        openTrailer(randomMovie);
                      }}
                      className="py-2.5 px-3 bg-red-600/15 hover:bg-red-600 text-red-400 hover:text-white border border-red-500/30 font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all"
                    >
                      <Youtube size={14} />
                      <span>Trailer</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => pickRandom()}
                      className="py-2.5 px-3 bg-theme-primary/15 hover:bg-theme-primary text-theme-primary hover:text-theme-base border border-theme-primary/30 font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all"
                    >
                      <WandSparkles size={14} />
                      <span>Spin Again</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setRandomMovie(null)}
                    className="w-full py-2 text-theme-muted hover:text-theme-text font-bold rounded-xl text-xs transition-colors"
                  >
                    Close
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {wishlistMovies.length === 0 ? (
        <div className="text-center py-12 px-4 bg-theme-surface/50 rounded-3xl border border-theme-border border-dashed space-y-3">
          <p className="text-theme-muted text-sm font-medium">
            {getThemeText('upNextEmpty')}
          </p>
          {onOpenAdd && (
            <button
              type="button"
              onClick={onOpenAdd}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-theme-primary text-theme-base text-xs font-bold shadow-sm hover:opacity-90 transition-all"
            >
              <Plus size={14} />
              <span>Add a Movie to Up Next</span>
            </button>
          )}
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5 sm:gap-4">
          {wishlistMovies.map(movie => (
            <MovieCard key={movie.id} movie={movie} />
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {wishlistMovies.map(movie => (
            <MovieListRow key={movie.id} movie={movie} />
          ))}
        </div>
      )}
    </section>
  );
}
