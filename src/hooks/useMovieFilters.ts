import { useState, useMemo, useEffect, useCallback } from 'react';
import { useData, Movie } from '../contexts/DataContext';
import { hapticFeedback } from '../utils/haptics';
import { calculateAverageRating, sortMoviesByDate } from '../constants/movies';

const STORAGE_KEY = 'fmn_view_mode';
const FILTERS_STORAGE_KEY = 'fmn_movie_filters';

type SortMode = 'recent' | 'title' | 'rating';
const SORT_MODES: SortMode[] = ['recent', 'title', 'rating'];

function parseDateTimestamp(date: string | undefined): number | null {
  if (!date || date === 'Unknown') return null;
  const timestamp = Date.parse(date);
  return Number.isFinite(timestamp) ? timestamp : null;
}

const getStoredFilters = (): { pickerFilter: string; genreFilter: string; sortMode: SortMode } => {
  try {
    const raw = localStorage.getItem(FILTERS_STORAGE_KEY);
    if (!raw) return { pickerFilter: 'all', genreFilter: 'all', sortMode: 'recent' };
    const parsed = JSON.parse(raw);
    const sortMode = SORT_MODES.includes(parsed.sortMode as SortMode) ? (parsed.sortMode as SortMode) : 'recent';
    return {
      pickerFilter: parsed.pickerFilter || 'all',
      genreFilter: parsed.genreFilter || 'all',
      sortMode,
    };
  } catch {
    return { pickerFilter: 'all', genreFilter: 'all', sortMode: 'recent' };
  }
};

export function useMovieFilters() {
  const { movies } = useData();

  const [viewMode, setViewMode] = useState<'grid' | 'list'>(() => {
    try { return (localStorage.getItem(STORAGE_KEY) as 'grid' | 'list') || 'grid'; } catch { return 'grid'; }
  });
  const [pickerFilter, setPickerFilter] = useState(() => getStoredFilters().pickerFilter);
  const [genreFilter, setGenreFilter] = useState(() => getStoredFilters().genreFilter);
  const [sortMode, setSortMode] = useState<SortMode>(() => getStoredFilters().sortMode);
  const [localQuery, setLocalQuery] = useState('');
  const [randomMovie, setRandomMovie] = useState<Movie | null>(null);

  const wishlistMovies = useMemo(() => movies.filter(m => m.status === 'wishlist'), [movies]);
  const watchedMoviesRaw = useMemo(() => movies.filter(m => m.status === 'watched'), [movies]);

  const matchesLocalQuery = useCallback((m: Movie, q: string) => {
    const clean = q.trim().toLowerCase();
    if (!clean) return true;
    if (m.title.toLowerCase().includes(clean)) return true;
    if (m.pickedBy.toLowerCase().includes(clean)) return true;
    if (m.genres?.some(g => g.toLowerCase().includes(clean))) return true;
    if (m.releaseYear && String(m.releaseYear).includes(clean)) return true;
    return false;
  }, []);

  const filteredWishlist = useMemo(() => {
    let list = [...wishlistMovies];
    if (pickerFilter !== 'all') list = list.filter(m => m.pickedBy === pickerFilter);
    if (genreFilter !== 'all') list = list.filter(m => (m.genres || []).includes(genreFilter));
    if (localQuery.trim()) list = list.filter(m => matchesLocalQuery(m, localQuery));
    if (sortMode === 'title') list.sort((a, b) => a.title.localeCompare(b.title));
    if (sortMode === 'rating') list.sort((a, b) => calculateAverageRating(b.ratings) - calculateAverageRating(a.ratings));
    if (sortMode === 'recent') {
      list.sort((a, b) => {
        const aTimestamp = parseDateTimestamp(a.date);
        const bTimestamp = parseDateTimestamp(b.date);

        // Put undated (or unparseable) entries after dated entries.
        if (aTimestamp === null && bTimestamp === null) {
          return a.title.localeCompare(b.title);
        }
        if (aTimestamp === null) return 1;
        if (bTimestamp === null) return -1;

        return bTimestamp - aTimestamp;
      });
    }
    return list;
  }, [wishlistMovies, pickerFilter, genreFilter, localQuery, matchesLocalQuery, sortMode]);

  const filteredWatched = useMemo(() => {
    let list = [...watchedMoviesRaw];
    if (pickerFilter !== 'all') list = list.filter(m => m.pickedBy === pickerFilter);
    if (genreFilter !== 'all') list = list.filter(m => (m.genres || []).includes(genreFilter));
    if (localQuery.trim()) list = list.filter(m => matchesLocalQuery(m, localQuery));
    if (sortMode === 'title') list.sort((a, b) => a.title.localeCompare(b.title));
    if (sortMode === 'rating') list.sort((a, b) => calculateAverageRating(b.ratings) - calculateAverageRating(a.ratings));
    if (sortMode === 'recent') list.sort(sortMoviesByDate);
    return list;
  }, [watchedMoviesRaw, pickerFilter, genreFilter, localQuery, matchesLocalQuery, sortMode]);

  const togglePicker = useCallback((pickerId: string) => {
    hapticFeedback.light();
    setPickerFilter(prev => {
      if (pickerId === 'all') return 'all';
      if (prev === 'all') return pickerId;
      return prev === pickerId ? 'all' : pickerId;
    });
  }, []);

  const pickRandom = useCallback(() => {
    if (filteredWishlist.length === 0) return;
    hapticFeedback.medium();

    const watchedByPicker = new Map<string, number>();
    const watchedGenres = new Set<string>();

    for (const movie of watchedMoviesRaw) {
      watchedByPicker.set(
        movie.pickedBy,
        (watchedByPicker.get(movie.pickedBy) ?? 0) + 1
      );

      if (movie.genres) {
        for (const genre of movie.genres) {
          watchedGenres.add(genre);
        }
      }
    }

    const getWeight = (movie: Movie): number => {
      const pickerWeight = Math.max(
        1,
        6 - (watchedByPicker.get(movie.pickedBy) ?? 0)
      );
      const hasNovelGenre =
        movie.genres?.some(genre => !watchedGenres.has(genre)) ?? false;
      const noveltyWeight = hasNovelGenre ? 4 : 1;

      return Math.min(12, pickerWeight + noveltyWeight);
    };

    const totalWeight = filteredWishlist.reduce(
      (total, movie) => total + getWeight(movie),
      0
    );

    if (totalWeight <= 0) {
      setRandomMovie(filteredWishlist[0]);
      return;
    }

    const target = Math.random() * totalWeight;
    let cumulativeWeight = 0;
    let picked = filteredWishlist[filteredWishlist.length - 1];

    for (const movie of filteredWishlist) {
      cumulativeWeight += getWeight(movie);
      if (target < cumulativeWeight) {
        picked = movie;
        break;
      }
    }

    setRandomMovie(picked);
  }, [filteredWishlist, watchedMoviesRaw]);

  // Persistence
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, viewMode);
  }, [viewMode]);

  useEffect(() => {
    localStorage.setItem(FILTERS_STORAGE_KEY, JSON.stringify({ pickerFilter, genreFilter, sortMode }));
  }, [pickerFilter, genreFilter, sortMode]);

  return {
    viewMode, setViewMode,
    pickerFilter, setPickerFilter, togglePicker,
    genreFilter, setGenreFilter,
    sortMode, setSortMode,
    localQuery, setLocalQuery,
    wishlistCount: wishlistMovies.length,
    watchedCount: watchedMoviesRaw.length,
    filteredWishlist, filteredWatched,
    pickRandom, randomMovie, setRandomMovie
  };
}
