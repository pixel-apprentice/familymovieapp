import React, { useState, useEffect } from 'react';
import { searchMovies, TMDBMovie, GENRE_MAP } from '../../services/tmdb';
import { getVibeSearchTerms, getFamilyRecommendations } from '../../services/gemini';
import { useData } from '../../contexts/DataContext';
import { isCouchModeEnabled } from '../../utils/isCouchMode';
import { useSettings } from '../../contexts/SettingsContext';
import { hapticFeedback } from '../../utils/haptics';
import { toast } from 'sonner';
import { useLocation } from 'react-router-dom';

const MATURE_KEYWORDS = ['gore', 'graphic', 'sexual', 'drug', 'abuse', 'torture', 'violence', 'nudity'];

function buildExistingSets(movies: ReturnType<typeof useData>['movies']): {
  existingTmdbIds: Set<string>;
  existingTitles: Set<string>;
} {
  const existingTmdbIds = new Set<string>(
    movies
      .filter(m => m.tmdbId)
      .map(m => m.tmdbId!.toString())
  );
  const existingTitles = new Set<string>(
    movies
      .filter(m => m.title)
      .map(m => m.title.toLowerCase().trim())
  );
  return { existingTmdbIds, existingTitles };
}

function markExistingResults(
  results: TMDBMovie[],
  existingTmdbIds: Set<string>,
  existingTitles: Set<string>
): TMDBMovie[] {
  return results.map(m => ({
    ...m,
    isExisting: existingTmdbIds.has(m.id.toString()) ||
      existingTitles.has((m.title || '').toLowerCase().trim())
  }));
}

function filterForSafety(results: TMDBMovie[], blockMatureThemes: boolean): TMDBMovie[] {
  if (!blockMatureThemes) return results;
  return results.filter(m => {
    const summary = (m.overview || '').toLowerCase();
    return !MATURE_KEYWORDS.some(k => summary.includes(k));
  });
}

export function useSearch() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<TMDBMovie[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('Processing...');
  const [selectedMovie, setSelectedMovie] = useState<TMDBMovie | null>(null);

  const { currentTurnIndex, movies, profiles, addMovie, couchState, pushCouchState, pushPulseEvent } = useData();
  const location = useLocation();
  const { allowRatedR, recommendationMode, blockMatureThemes } = useSettings();

  useEffect(() => {
    if (!loading) return;
    const messages = [
      'Analyzing family favorites...',
      'Consulting the movie critics...',
      'Popping the popcorn...',
      'Finding hidden gems...',
      'Checking the archives...',
      'Almost there...'
    ];
    let i = 0;
    setLoadingMessage(messages[0]);
    const interval = setInterval(() => {
      i = (i + 1) % messages.length;
      setLoadingMessage(messages[i]);
    }, 3000);
    return () => clearInterval(interval);
  }, [loading]);

  const isCouchMode = isCouchModeEnabled(location.search);

  useEffect(() => {
    if (isCouchMode) return;

    const timer = setTimeout(() => {
      pushCouchState({ searchQuery: query });
    }, 300);

    return () => clearTimeout(timer);
  }, [query, isCouchMode, pushCouchState]);

  useEffect(() => {
    if (isCouchMode && couchState?.searchQuery !== undefined && couchState.searchQuery !== query) {
      setQuery(couchState.searchQuery);
    }
  }, [isCouchMode, couchState?.searchQuery]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanQuery = query.trim();
    if (!cleanQuery) return;

    setLoading(true);
    setResults([]);
    try {
      const allFound = await searchMovies(cleanQuery, undefined, allowRatedR);
      
      const { existingTmdbIds, existingTitles } = buildExistingSets(movies);
      const marked = markExistingResults(allFound, existingTmdbIds, existingTitles);
      const filtered = filterForSafety(marked, blockMatureThemes);

      if (filtered.length === 0 && allFound.length > 0) {
        toast.info('Filtered results for safety guidelines.');
      } else if (filtered.length === 0) {
        toast.info(`No results found for "${cleanQuery}"`);
      } else {
        setResults(filtered);
      }
    } catch (error: any) {
      console.error('Smart search error:', error);
      toast.error(`Search failed: ${error.message || 'Error connecting to services'}`);
    } finally {
      setLoading(false);
    }
  };

  const handleRecommend = async () => {
    setLoading(true);
    setResults([]);
    try {
      const currentUser = profiles[currentTurnIndex]?.id || 'Family';
      const profileNames = profiles.map(p => p.name);
      const history = movies.filter(() => true);

      if (history.length === 0) {
        toast.info('Add watched movies first to get recommendations!');
        return;
      }

      const recommendations = await getFamilyRecommendations(
        history,
        currentUser,
        profileNames,
        allowRatedR || recommendationMode !== 'safe'
      );

      const settled = await Promise.allSettled(
        recommendations.map(rec => searchMovies(rec.title, undefined, allowRatedR).then(res => {
          if (res[0]) { res[0].reason = rec.reason; }
          return res[0] ?? null;
        }))
      );

      const { existingTmdbIds, existingTitles } = buildExistingSets(movies);
      let found: TMDBMovie[] = [];

      for (const result of settled) {
        if (result.status === 'fulfilled' && result.value) found.push(result.value);
      }

      found = markExistingResults(found, existingTmdbIds, existingTitles);
      found = filterForSafety(found, blockMatureThemes || recommendationMode === 'safe');

      if (recommendationMode === 'familiar') {
        found = found.filter(f => (f.reason || '').toLowerCase().includes('like') || (f.reason || '').toLowerCase().includes('similar'));
      }
      if (recommendationMode === 'explore') {
        found = found.filter(f => (f.reason || '').toLowerCase().includes('new') || (f.reason || '').toLowerCase().includes('different'));
      }

      if (found.length === 0) {
        toast.info('No recommendations matched your current mode/preferences.');
      } else {
        setResults(found);
      }
    } catch (error: any) {
      console.error('Recommend error:', error);
      toast.error(`Recommendation failed: ${error.message || 'Could not reach the AI service'}`);
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = (movie: TMDBMovie) => setSelectedMovie(movie);

  const handleMovieAdded = () => {
    if (selectedMovie) {
      setResults(prev => prev.filter(r => r.id !== selectedMovie.id));
      setSelectedMovie(null);
    }
  };

  const handleQuickAdd = async (movie: TMDBMovie, targetPickerId?: string) => {
    try {
      hapticFeedback.success();
      const profile = targetPickerId ? profiles.find(p => p.id === targetPickerId) : profiles[currentTurnIndex];
      const targetId = profile?.id || 'Family';
      const targetName = profile?.name || 'Family';

      const releaseYear = movie.release_date ? parseInt(movie.release_date.split('-')[0], 10) : undefined;

      const movieToAdd = {
        tmdbId: String(movie.id),
        title: movie.title,
        status: 'wishlist' as const,
        pickedBy: targetId,
        poster_url: movie.poster_path ? `https://image.tmdb.org/t/p/w500${movie.poster_path}` : '',
        summary: movie.overview,
        releaseYear: releaseYear && !isNaN(releaseYear) ? releaseYear : undefined,
        genres: movie.genre_ids?.map(id => GENRE_MAP[id]).filter(Boolean),
        ratings: {}
      };

      await addMovie(movieToAdd);
      
      // Notify TV about the new addition
      await pushPulseEvent({
        type: 'added',
        target: 'tv',
        userName: targetName,
        movieTitle: movie.title,
      });
      setResults(prev => prev.filter(r => r.id !== movie.id));
      toast.success(`Added "${movie.title}" for ${targetName}!`);
    } catch (e) {
      console.error('Quick add failed:', e);
      toast.error('Failed to add movie.');
    }
  };

  return {
    query, setQuery,
    results, setResults,
    loading, loadingMessage,
    selectedMovie, setSelectedMovie,
    handleSearch,
    handleRecommend,
    handleAdd,
    handleMovieAdded,
    handleQuickAdd,
    profiles
  };
}
