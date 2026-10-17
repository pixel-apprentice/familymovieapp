import { apiFetch as fetch } from './apiClient';
import { API_BASE } from './apiConfig';

export const isTMDBConfigured = () => true; // Handled on backend

export interface TMDBMovie {
  id: number;
  title: string;
  poster_path: string | null;
  release_date: string;
  overview: string;
  genre_ids?: number[];
  reason?: string;
  trailerKey?: string;
  isExisting?: boolean;
}

export const GENRE_MAP: Record<number, string> = {
  28: 'Action',
  12: 'Adventure',
  16: 'Animation',
  35: 'Comedy',
  80: 'Crime',
  99: 'Documentary',
  18: 'Drama',
  10751: 'Family',
  14: 'Fantasy',
  36: 'History',
  27: 'Horror',
  10402: 'Music',
  9648: 'Mystery',
  10749: 'Romance',
  878: 'Sci-Fi',
  10770: 'TV Movie',
  53: 'Thriller',
  10752: 'War',
  37: 'Western'
};

/**
 * Search TMDB for movies. Throws on failure (no silent dummy fallback).
 * Caller is responsible for catching and showing user-facing errors.
 */
export async function searchMovies(
  query: string,
  year?: string,
  allowRatedR?: boolean
): Promise<TMDBMovie[]> {
  if (!query) return [];
  const doSearch = async (q: string): Promise<TMDBMovie[]> => {
    let url = `${API_BASE}/api/tmdb/search?query=${encodeURIComponent(q)}`;
    if (year) url += `&year=${year}`;
    if (allowRatedR) url += `&allowR=true`;

    const response = await fetch(url);
    if (!response.ok) {
      let message = `Search failed (${response.status})`;
      try {
        const data = await response.json();
        if (data?.error) message = data.error;
      } catch { /* ignore JSON parse failure */ }
      throw new Error(message);
    }
    const data = await response.json();
    const baseResults: TMDBMovie[] = data.results || [];

    const MAX_TRAILER_ENRICHMENTS = 4;
    const resultsToEnrich = baseResults.slice(0, MAX_TRAILER_ENRICHMENTS);

    // Enrich top results with exact trailer keys (avoids N+1 waterfall on mobile)
    await Promise.all(
      resultsToEnrich.map(async (movie) => {
        try {
          const details = await getMovieDetails(movie.id) as any;
          if (details?.videos?.results?.length > 0) {
            // Find the primary YouTube trailer
            const trailers = details.videos.results.filter((v: any) => v.site === 'YouTube' && v.type === 'Trailer');
            if (trailers.length > 0) {
              // Prefer official trailers if possible
              const official = trailers.find((t: any) => t.official);
              movie.trailerKey = official ? official.key : trailers[0].key;
            }
          }
        } catch {
          console.warn("Failed to enrich trailer for", movie.title);
        }
      })
    );

    return baseResults;
  };

  // Pass 1: Exact search
  let results = await doSearch(query);

  // Pass 2: Fallbacks if no results
  if (results.length === 0) {
    let fallbackQuery = query.toLowerCase().trim();
    let tryFallback = false;

    // 1. Strip trailing 's' (e.g., "Migrations" -> "Migration")
    if (fallbackQuery.endsWith('s') && fallbackQuery.length > 3) {
      fallbackQuery = fallbackQuery.slice(0, -1);
      tryFallback = true;
    }
    // 2. Strip leading "The " (e.g., "The Jumanji" -> "Jumanji")
    else if (fallbackQuery.startsWith('the ')) {
      fallbackQuery = fallbackQuery.slice(4);
      tryFallback = true;
    }
    // 3. Typo fix: ending in 'ie' -> 'y' (e.g., "Vinnie" -> "Vinny")
    else if (fallbackQuery.endsWith('ie')) {
      fallbackQuery = fallbackQuery.slice(0, -2) + 'y';
      tryFallback = true;
    }

    if (tryFallback && fallbackQuery) {
      console.log(`No results for "${query}", falling back to "${fallbackQuery}"...`);
      results = await doSearch(fallbackQuery);
    }
  }

  return results;
}


const ROMAN_NUMERALS: Record<string, string> = {
  i: '1',
  ii: '2',
  iii: '3',
  iv: '4',
  v: '5',
  vi: '6',
  vii: '7',
  viii: '8',
  ix: '9',
  x: '10'
};

const normalizeTitle = (title: string): string => {
  if (!title) return '';

  return title
    .toLowerCase()
    .replace(/\b(i|ii|iii|iv|v|vi|vii|viii|ix|x)\b/g, (roman) => {
      return ROMAN_NUMERALS[roman] ?? roman;
    })
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
};

const extractQueryYear = (query: string): string | undefined => {
  const match = query.match(/\b(?:18|19|20)\d{2}\b/);
  return match?.[0];
};

const getReleaseYear = (releaseDate?: string): string | undefined => {
  const match = releaseDate?.match(/^\d{4}/);
  return match?.[0];
};

const getJaccardSimilarity = (leftTokens: string[], rightTokens: string[]): number => {
  const left = new Set(leftTokens);
  const right = new Set(rightTokens);

  if (left.size === 0 || right.size === 0) return 0;

  let intersection = 0;
  for (const token of left) {
    if (right.has(token)) intersection++;
  }

  const union = left.size + right.size - intersection;
  return union === 0 ? 0 : intersection / union;
};

/**
 * Picks the best movie match using title-token similarity and optional query-year matching.
 * TMDB search order remains the deterministic tie-breaker.
 */
export function pickBestMovieMatch(query: string, results: TMDBMovie[]): TMDBMovie | null {
  if (!results || results.length === 0) return null;

  const queryYear = extractQueryYear(query);

  // Remove the year from title matching so "Dune 2021" compares title tokens as "dune"
  const queryWithoutYear = queryYear
    ? query.replace(new RegExp(`\\b${queryYear}\\b`), ' ')
    : query;

  const normalizedQuery = normalizeTitle(queryWithoutYear);
  const queryTokens = normalizedQuery.split(' ').filter(Boolean);

  const scored = results.map((movie, index) => {
    if (!movie.title) return { movie, score: -1, index };

    const normalizedTitle = normalizeTitle(movie.title);
    const titleTokens = normalizedTitle.split(' ').filter(Boolean);

    const titleSimilarity = getJaccardSimilarity(queryTokens, titleTokens);
    const releaseYear = getReleaseYear(movie.release_date);

    let score = titleSimilarity;

    if (queryYear) {
      if (releaseYear === queryYear) {
        // A matching requested year should reliably win among same/similar titles
        score += 0.5;
      } else if (releaseYear) {
        // Known, incorrect years should lose to equivalent title matches with the right year
        score -= 0.15;
      }
    }

    // Slight preference for catalog completeness (has poster)
    if (movie.poster_path) {
      score += 0.05;
    }

    return { movie, score, index };
  });

  scored.sort((a, b) => {
    if (b.score !== a.score) {
      return b.score - a.score;
    }

    // Preserve TMDB's original natural ranking when scores tie
    return a.index - b.index;
  });

  return scored[0]?.movie ?? results[0];
}

export async function getMovieDetails(id: number): Promise<TMDBMovie | null> {
  const response = await fetch(`${API_BASE}/api/tmdb/details/${id}`);
  if (!response.ok) {
    console.warn(`TMDB details fetch failed for id=${id}: ${response.status}`);
    return null;
  }
  return response.json();
}
