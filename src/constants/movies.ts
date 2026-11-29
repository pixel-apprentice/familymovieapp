import { Movie } from '../types/movie';



export const POSTER_BASE_URL = 'https://image.tmdb.org/t/p/w500';
export const POSTER_HD_URL = 'https://image.tmdb.org/t/p/w780';

export const getPosterUrl = (path?: string, hd = false) => {
  if (!path) return '';
  if (path.startsWith('http')) return path;
  return `${hd ? POSTER_HD_URL : POSTER_BASE_URL}${path}`;
};

export const calculateAverageRating = (ratings: Record<string, number> = {}) => {
  const values = Object.values(ratings).filter((r): r is number => typeof r === 'number' && r > 0);
  if (values.length === 0) return 0;
  return parseFloat((values.reduce((a, b) => a + b, 0) / values.length).toFixed(1));
};

export const sortMoviesByDate = (a: { date?: string }, b: { date?: string }) => {
  const aDate = a.date === 'Unknown' ? null : a.date;
  const bDate = b.date === 'Unknown' ? null : b.date;
  if (!aDate && !bDate) return 0;
  if (!aDate) return 1;
  if (!bDate) return -1;
  return new Date(bDate).getTime() - new Date(aDate).getTime();
};

export const getWatchedMovies = (movies: Movie[]) => {
  return movies.filter(m => m.status === 'watched').sort(sortMoviesByDate);
};

const sortWatchDatesDesc = (dates: string[]): string[] => {
  return [...dates].sort((a, b) => {
    if (a === 'Unknown' && b === 'Unknown') return 0;
    if (a === 'Unknown') return 1;
    if (b === 'Unknown') return -1;
    return b.localeCompare(a);
  });
};

export const getWatchHistory = (movie: Pick<Movie, 'status' | 'date' | 'watchHistory'>): string[] => {
  if (Array.isArray(movie.watchHistory) && movie.watchHistory.length > 0) {
    return sortWatchDatesDesc(movie.watchHistory.filter((d): d is string => typeof d === 'string' && d.trim().length > 0));
  }
  if (movie.status === 'watched' && movie.date && movie.date.trim().length > 0) {
    return [movie.date];
  }
  return [];
};

export const getWatchCount = (movie: Pick<Movie, 'status' | 'date' | 'watchHistory'>): number => {
  return getWatchHistory(movie).length;
};

export const buildRewatchUpdate = (
  movie: Pick<Movie, 'status' | 'date' | 'watchHistory'>,
  rewatchDate: string = new Date().toISOString().split('T')[0]
): { status: 'watched'; date: string; watchHistory: string[]; alreadyRecorded: boolean } => {
  const existing = getWatchHistory(movie);
  const alreadyRecorded = rewatchDate !== 'Unknown' && existing.includes(rewatchDate);
  const combined = alreadyRecorded ? existing : [...existing, rewatchDate];
  const watchHistory = sortWatchDatesDesc(combined);
  const latestDate = watchHistory.find(d => d !== 'Unknown') || watchHistory[0] || rewatchDate;
  return {
    status: 'watched',
    date: latestDate,
    watchHistory,
    alreadyRecorded,
  };
};

export const removeWatchDateFromHistory = (
  movie: Pick<Movie, 'status' | 'date' | 'watchHistory'>,
  dateToRemove: string
): { date: string; watchHistory: string[] } => {
  const existing = getWatchHistory(movie);
  const idx = existing.indexOf(dateToRemove);
  const next = idx >= 0 ? [...existing.slice(0, idx), ...existing.slice(idx + 1)] : existing;
  const watchHistory = sortWatchDatesDesc(next);
  return {
    date: watchHistory[0] || 'Unknown',
    watchHistory,
  };
};
