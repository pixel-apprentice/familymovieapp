import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';
import { AddMovieModal } from './AddMovieModal';

import { useSearch } from './search/useSearch';
import { SearchForms } from './search/SearchForms';
import { SearchResults } from './search/SearchResults';

interface SearchPanelProps {
  initialQuery?: string;
  onClose?: () => void;
}

export function SearchPanel({ initialQuery, onClose }: SearchPanelProps) {
  const { theme } = useTheme();

  const {
    query,
    setQuery,
    results,
    setResults,
    loading,
    loadingMessage,
    selectedMovie,
    setSelectedMovie,
    handleSearch,
    handleRecommend,
    handleAdd,
    handleMovieAdded,
    handleQuickAdd,
    handleQuickRewatch,
    movies,
    profiles
  } = useSearch();

  useEffect(() => {
    if (initialQuery && initialQuery.trim()) {
      setQuery(initialQuery);
    }
  }, [initialQuery, setQuery]);

  return (
    <div className={`w-full max-w-3xl mx-auto p-4 sm:p-5 bg-theme-surface rounded-3xl border border-theme-border shadow-2xl relative overflow-hidden ${theme === 'modern-pinnacle' ? 'border-white/15 bg-theme-surface/95 backdrop-blur-2xl' : ''
      } ${theme === 'modern-luminous' ? 'border-black/10 bg-theme-surface/95 backdrop-blur-2xl' : ''
      }`}>
      <div className="flex items-center justify-between gap-3 mb-3">
        <div>
          <h2 className="text-base sm:text-lg font-black text-theme-text tracking-tight">
            Add or Discover a Movie
          </h2>
          <p className="text-xs text-theme-muted">
            Search TMDB to add to a family member&apos;s queue, or tap the sparkles for AI ideas
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-theme-muted hover:text-theme-text hover:bg-theme-base/80 transition-colors"
            aria-label="Close Add Movie modal"
          >
            <X size={18} />
          </button>
        )}
      </div>

      <div className="flex flex-col gap-3">
        <SearchForms
          query={query}
          setQuery={setQuery}
          loading={loading}
          handleSearch={handleSearch}
          handleRecommend={handleRecommend}
        />

        {loading && (
          <div className="flex flex-col items-center justify-center py-14 gap-4">
            <span className="text-xs font-mono text-theme-primary animate-pulse uppercase tracking-widest text-center px-4">{loadingMessage}</span>
            <div className="w-10 h-10 border-4 border-theme-border border-t-theme-primary rounded-full animate-spin" />
          </div>
        )}

        <SearchResults
          results={results}
          setResults={setResults}
          handleAdd={handleAdd}
          handleQuickAdd={handleQuickAdd}
          handleQuickRewatch={handleQuickRewatch}
          movies={movies}
          profiles={profiles}
        />
      </div>

      {selectedMovie && (
        <AddMovieModal
          movie={selectedMovie}
          onClose={() => setSelectedMovie(null)}
          onAdded={handleMovieAdded}
        />
      )}
    </div>
  );
}

