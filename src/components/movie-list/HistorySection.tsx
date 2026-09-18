import React from 'react';
import { Movie, FamilyProfile } from '../../contexts/DataContext';
import { MovieCard } from '../MovieCard';
import { MovieListRow } from '../MovieListRow';
import { useTheme, useThemeText } from '../../contexts/ThemeContext';
import { calculateAverageRating } from '../../constants/movies';

interface HistorySectionProps {
  watchedMovies: Movie[];
  profiles: FamilyProfile[];
  viewMode: 'grid' | 'list';
}

export function HistorySection({ watchedMovies, profiles, viewMode }: HistorySectionProps) {
  const { theme } = useTheme();
  const getThemeText = useThemeText();
  return (
    <section className="space-y-4 pt-4 sm:pt-6 border-t border-theme-border/40">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <h2 className="text-xl md:text-2xl font-black text-theme-text uppercase tracking-tight opacity-70">
            {getThemeText('historyTitle')}
          </h2>
          <span className="px-2 py-0.5 rounded-full bg-theme-border/50 text-theme-muted font-mono text-xs font-black">
            {watchedMovies.length}
          </span>
        </div>
      </div>

      {watchedMovies.length === 0 ? (
        <div className="text-center py-12 bg-theme-surface/50 rounded-3xl border border-theme-border border-dashed">
          <p className="text-theme-muted font-mono text-sm uppercase tracking-widest">
            {getThemeText('historyEmpty')}
          </p>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5 sm:gap-4 opacity-90 hover:opacity-100 transition-opacity duration-300">
          {watchedMovies.map(movie => (
            <MovieCard key={movie.id} movie={movie} />
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {watchedMovies.map(movie => (
            <MovieListRow key={movie.id} movie={movie} />
          ))}
        </div>
      )}
    </section>
  );
}
