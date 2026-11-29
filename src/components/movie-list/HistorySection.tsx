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

export function HistorySection({ watchedMovies, viewMode }: HistorySectionProps) {
  const getThemeText = useThemeText();
  return (
    <section className="space-y-4">
      {watchedMovies.length === 0 ? (
        <div className="text-center py-12 bg-theme-surface/50 rounded-3xl border border-theme-border border-dashed">
          <p className="text-theme-muted text-sm font-medium">
            {getThemeText('historyEmpty')}
          </p>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5 sm:gap-4">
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
