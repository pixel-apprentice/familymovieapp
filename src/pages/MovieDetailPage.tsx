import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useData } from '../contexts/DataContext';
import { useModal } from '../contexts/ModalContext';
import { ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import { movieService } from '../services/movieService';
import { handleError } from '../utils/errorHandler';
import { toast } from 'sonner';
import { MovieActions } from '../components/movie/MovieActions';
import { hapticFeedback } from '../utils/haptics';
import { getWatchPartyIdeas } from '../services/gemini';
import { useMovieFilters } from '../hooks/useMovieFilters';
import { MovieDetailHeader } from '../components/movie/MovieDetailHeader';
import { MovieDetailRankings } from '../components/movie/MovieDetailRankings';
import { MovieDetailPartyPack } from '../components/movie/MovieDetailPartyPack';
import { removeWatchDateFromHistory } from '../constants/movies';

export function MovieDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { movies, updateMovie, markWatched, recordRewatch, skipTurn, removeMovie, profiles, pushPulseEvent } = useData();
  const { showModal } = useModal();

  const movie = movies.find(m => m.id === id);

  const [isSending] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isGeneratingPack, setIsGeneratingPack] = useState(false);
  const [watchPartyPack, setWatchPartyPack] = useState<{ snack: string; activity: string; prompt: string } | null>(null);
  const [editForm, setEditForm] = useState({ date: '', status: 'wishlist' as const, pickedBy: '' });
  // Optimistic UI: local copy of ratings that updates instantly on tap
  const [localRatings, setLocalRatings] = useState<Record<string, number>>({});

  // Navigation Logic
  const { filteredWishlist, filteredWatched } = useMovieFilters();
  const isWishlist = movie?.status === 'wishlist';
  const activeList = isWishlist ? filteredWishlist : filteredWatched;
  const currentIdx = movie ? activeList.findIndex(m => m.id === movie.id) : -1;
  const prevMovie = currentIdx > 0 ? activeList[currentIdx - 1] : null;
  const nextMovie = currentIdx !== -1 && currentIdx < activeList.length - 1 ? activeList[currentIdx + 1] : null;

  useEffect(() => {
    if (movie && (!isEditing || editForm.pickedBy === '')) {
      setEditForm({
        date: movie.date || '',
        status: movie.status || 'wishlist',
        pickedBy: movie.pickedBy || ''
      });
    }
  }, [movie, isEditing]);

  // Sync localRatings when Firestore data arrives (but don't overwrite while user is actively rating)
  const isRatingRef = React.useRef(false);
  useEffect(() => {
    if (!isRatingRef.current && movie?.ratings) {
      setLocalRatings(movie.ratings);
    }
  }, [movie?.ratings]);

  useEffect(() => {
    if (id) {
      window.scrollTo(0, 0);
    }
  }, [id]);

  const handleRefreshMetadata = async () => {
    if (!movie || isRefreshing) return;
    setIsRefreshing(true);
    try {
      const metadata = await movieService.fetchMetadata(movie.title, movie.tmdbId);
      if (metadata) {
        await updateMovie(movie.id, metadata);
      } else {
        toast.error(`No metadata found for "${movie.title}"`);
      }
    } catch (error) {
      handleError(error, "Failed to refresh metadata");
    } finally {
      setIsRefreshing(false);
    }
  };

  const generateWatchPartyPack = async () => {
    if (!movie) return;
    setIsGeneratingPack(true);
    try {
      const pack = await getWatchPartyIdeas(movie.title, movie.genres, movie.summary);
      setWatchPartyPack(pack);
      hapticFeedback.success();
    } catch (err) {
      handleError(err, "Failed to generate party ideas");
    } finally {
      setIsGeneratingPack(false);
    }
  };

  const handleMarkWatched = async () => {
    if (!movie) return;
    try {
      await markWatched(movie.id);
      await skipTurn();
      const profile = profiles.find(p => p.id === movie.pickedBy);
      await pushPulseEvent({
        type: 'watched',
        target: 'all',
        userName: profile?.name || movie.pickedBy || 'Someone',
        movieTitle: movie.title,
      });
      toast.success(`Marked "${movie.title}" as watched & advanced turn!`);
    } catch (error) {
      handleError(error, "Failed to mark watched");
    }
  };

  const handleRecordRewatch = async (rewatchDate?: string) => {
    if (!movie) return;
    try {
      const { alreadyRecorded } = await recordRewatch(movie.id, rewatchDate);
      if (alreadyRecorded) {
        toast.info(`Already recorded a watch for ${rewatchDate || 'today'}!`);
        return;
      }
      toast.success(`Recorded rewatch for "${movie.title}"!`);
      const profile = profiles.find(p => p.id === movie.pickedBy);
      await pushPulseEvent({
        type: 'watched',
        target: 'all',
        userName: profile?.name || movie.pickedBy || 'Someone',
        movieTitle: movie.title,
      });
    } catch (error) {
      handleError(error, "Failed to record rewatch");
    }
  };

  const handleRemoveWatchDate = async (dateToRemove: string) => {
    if (!movie) return;
    try {
      const updates = removeWatchDateFromHistory(movie, dateToRemove);
      await updateMovie(movie.id, updates);
      toast.success(`Removed watch date ${dateToRemove}`);
    } catch (error) {
      handleError(error, "Failed to remove watch date");
    }
  };

  const handleRatingToggle = async (profileId: string, star: number) => {
    const currentRating = localRatings[profileId] || 0;
    const newRating = movieService.calculateNewRating(currentRating, star);

    // 1. Optimistic update — instant feedback
    const previousRatings = { ...localRatings };
    const newRatings = { ...localRatings, [profileId]: newRating };
    isRatingRef.current = true;
    setLocalRatings(newRatings);
    if (newRating % 1 !== 0) hapticFeedback.light();
    else hapticFeedback.medium();

    try {
      // 2. Silent async sync to Firestore
      await updateMovie(movie!.id, { ratings: newRatings });
      
      const profile = profiles.find(p => p.id === profileId);
      if (profile && newRating > 0) {
        await pushPulseEvent({
          type: 'rating',
          target: 'all',
          userName: profile.name,
          movieTitle: movie!.title,
          value: newRating
        });
      }
    } catch (error) {
      // 3. Rollback on failure
      setLocalRatings(previousRatings);
      handleError(error, "Failed to update rating");
    } finally {
      isRatingRef.current = false;
    }
  };

  const handleSave = async () => {
    if (!movie) return;
    try {
      await updateMovie(movie.id, editForm);
      setIsEditing(false);
      toast.success('Movie details updated successfully!');
    } catch (error) {
      handleError(error, "Failed to save changes");
    }
  };

  const handleDelete = async () => {
    if (!movie) return;
    const confirmed = await showModal({
      type: 'confirm',
      title: 'Delete Movie',
      message: 'Are you sure you want to delete this movie?',
      confirmText: 'Delete',
      cancelText: 'Cancel'
    });

    if (confirmed) {
      await removeMovie(movie.id);
      navigate('/');
    }
  };

  const handlePlexRequest = () => {
    if (!movie) return;
    movieService.requestPlex(movie.title, movie.tmdbId);
  };

  if (!movie) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <h2 className="text-2xl font-black uppercase tracking-widest text-theme-muted">Movie not found</h2>
        <button onClick={() => navigate('/')} className="px-6 py-3 bg-theme-primary text-theme-base font-black rounded-xl uppercase text-xs tracking-widest">Go Back Home</button>
      </div>
    );
  }

  const trailerUrl = movie.trailerKey
    ? `https://www.youtube.com/watch?v=${movie.trailerKey}`
    : `https://www.youtube.com/results?search_query=${encodeURIComponent(movie.title + ' movie trailer')}`;

  return (
    <div className="w-full max-w-4xl mx-auto px-4 py-2 md:py-4">
      <div className="flex items-center justify-between mb-4">
        <button onClick={() => navigate('/')} className="flex items-center gap-2 text-theme-muted hover:text-theme-primary transition-colors group">
          <ChevronLeft size={20} className="group-hover:-translate-x-1 transition-transform" />
          <span className="text-xs font-black uppercase tracking-widest">Back</span>
        </button>

        {currentIdx !== -1 && (
          <div className="flex items-center gap-2">
            <button onClick={() => prevMovie && navigate(`/movie/${prevMovie.id}`)} disabled={!prevMovie} className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest border border-theme-border hover:border-theme-primary hover:text-theme-primary transition-all disabled:opacity-30 disabled:cursor-not-allowed touch-manipulation">
              <ChevronLeft size={12} /> Prev
            </button>
            <span className="text-[10px] text-theme-muted font-mono">{currentIdx + 1} / {activeList.length}</span>
            <button onClick={() => nextMovie && navigate(`/movie/${nextMovie.id}`)} disabled={!nextMovie} className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest border border-theme-border hover:border-theme-primary hover:text-theme-primary transition-all disabled:opacity-30 disabled:cursor-not-allowed touch-manipulation">
              Next <ChevronRight size={12} />
            </button>
          </div>
        )}
      </div>

      <MovieDetailHeader
        movie={movie}
        isEditing={isEditing}
        editForm={editForm}
        setEditForm={setEditForm}
        profiles={profiles}
        handleSave={handleSave}
        setIsEditing={setIsEditing}
        handleRefreshMetadata={handleRefreshMetadata}
        isRefreshing={isRefreshing}
        generateWatchPartyPack={generateWatchPartyPack}
        isGeneratingPack={isGeneratingPack}
        Sparkles={Sparkles}
        onRemoveWatchDate={handleRemoveWatchDate}
      />

      <MovieDetailRankings
        movie={movie}
        profiles={profiles}
        localRatings={localRatings}
        handleRatingToggle={handleRatingToggle}
      />

      <MovieDetailPartyPack
        pack={watchPartyPack}
        isVisible={!!watchPartyPack}
        onClose={() => setWatchPartyPack(null)}
      />

      <div className="pt-2">
        <MovieActions 
          movie={movie} 
          trailerUrl={trailerUrl} 
          isSending={isSending} 
          handlePlexRequest={handlePlexRequest} 
          markWatched={handleMarkWatched} 
          recordRewatch={handleRecordRewatch}
          handleDelete={handleDelete} 
        />
      </div>
    </div>
  );
}
