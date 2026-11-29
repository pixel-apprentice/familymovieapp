import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useData } from '../contexts/DataContext';
import { hapticFeedback } from '../utils/haptics';
import { UpNextSection } from './movie-list/UpNextSection';
import { HistorySection } from './movie-list/HistorySection';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronUp, Plus } from 'lucide-react';
import { FilterBar } from './movie-list/FilterBar';
import { useMovieFilters } from '../hooks/useMovieFilters';

interface MovieListProps {
  onOpenAdd?: (initialQuery?: string) => void;
}

export function MovieList({ onOpenAdd }: MovieListProps) {
  const { profiles } = useData();
  const location = useLocation();
  const navigate = useNavigate();
  const {
    viewMode, setViewMode,
    pickerFilter, togglePicker,
    sortMode, setSortMode,
    localQuery, setLocalQuery,
    wishlistCount, watchedCount,
    filteredWishlist, filteredWatched,
    pickRandom, randomMovie, setRandomMovie
  } = useMovieFilters();

  const activeTab: 'up-next' | 'history' = location.search.includes('tab=history') ? 'history' : 'up-next';
  const [showBackToTop, setShowBackToTop] = useState(false);

  // PWA shortcut: /?action=random triggers this via custom event
  useEffect(() => {
    const handleShortcutRandom = () => {
      if (activeTab !== 'up-next') navigate('/');
      pickRandom();
    };
    window.addEventListener('fmn:shortcut-random', handleShortcutRandom);
    return () => window.removeEventListener('fmn:shortcut-random', handleShortcutRandom);
  }, [activeTab, navigate, pickRandom]);

  useEffect(() => {
    const handleScroll = () => setShowBackToTop((window.scrollY ?? 0) > 500);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToTop = () => {
    hapticFeedback.light();
    try {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    }
  };

  const activeItems = activeTab === 'up-next' ? filteredWishlist : filteredWatched;

  return (
    <div className="flex flex-col gap-3 sm:gap-4 w-full max-w-6xl mx-auto px-0 py-0.5">
      <FilterBar 
        profiles={profiles} 
        pickerFilter={pickerFilter} 
        togglePicker={togglePicker} 
        viewMode={viewMode} 
        setViewMode={setViewMode}
        activeTab={activeTab}
        localQuery={localQuery}
        setLocalQuery={setLocalQuery}
        sortMode={sortMode}
        setSortMode={setSortMode}
        pickRandom={pickRandom}
        itemCount={activeTab === 'up-next' ? wishlistCount : watchedCount}
      />

      {localQuery.trim() && activeItems.length === 0 && onOpenAdd && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 rounded-2xl bg-theme-surface/70 border border-theme-border">
          <p className="text-xs text-theme-muted">
            No movies matching <strong className="text-theme-text">&ldquo;{localQuery.trim()}&rdquo;</strong> in {activeTab === 'up-next' ? 'Up Next' : 'History'}.
          </p>
          <button
            type="button"
            onClick={() => onOpenAdd(localQuery.trim())}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-theme-primary text-theme-base text-xs font-bold shadow-sm hover:opacity-90 transition-all shrink-0"
          >
            <Plus size={14} />
            <span>Search TMDB for &ldquo;{localQuery.trim()}&rdquo;</span>
          </button>
        </div>
      )}

      <div>
        {activeTab === 'up-next' ? (
          <UpNextSection
            wishlistMovies={filteredWishlist}
            pickRandom={pickRandom}
            randomMovie={randomMovie}
            setRandomMovie={setRandomMovie}
            viewMode={viewMode}
            onOpenAdd={onOpenAdd ? () => onOpenAdd() : undefined}
          />
        ) : (
          <HistorySection
            watchedMovies={filteredWatched}
            profiles={profiles}
            viewMode={viewMode}
          />
        )}
      </div>

      <AnimatePresence>
        {showBackToTop && (
          <motion.button
            key="back-to-top"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            transition={{ duration: 0.25 }}
            onClick={scrollToTop}
            aria-label="Back to top"
            className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom,0px))] md:bottom-6 right-5 z-50 flex items-center gap-2 px-4 py-2.5 bg-theme-primary text-theme-base rounded-2xl font-bold text-xs shadow-2xl active:scale-95 touch-manipulation"
          >
            <ChevronUp size={14} /><span>Top</span>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
