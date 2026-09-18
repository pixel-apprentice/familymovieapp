import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ExternalLink, Star, Check, ChevronRight, Youtube } from 'lucide-react';
import { Movie } from '../contexts/DataContext';
import { useData } from '../contexts/DataContext';
import { hapticFeedback } from '../utils/haptics';
import { useTheme, useThemeText } from '../contexts/ThemeContext';
import { isCouchModeEnabled } from '../utils/isCouchMode';
import { useTrailerModal } from '../contexts/TrailerModalContext';

interface MovieListRowProps {
    movie: Movie;
}

interface MovieListRowInnerProps {
    movie: Movie;
    profiles: any[];
    markWatched: (id: string) => void;
    theme: string;
    getThemeText: (key: string) => string;
    isCouchMode: boolean;
}

const MovieListRowInner = React.memo(({ movie, profiles, markWatched, theme, getThemeText, isCouchMode }: MovieListRowInnerProps) => {
    const navigate = useNavigate();
    const { openTrailer } = useTrailerModal();
    const profile = profiles.find(p => p.id === movie.pickedBy);
    const pickerColor = profile?.color || 'currentColor';

    const avgRating = (() => {
        const values = Object.values(movie.ratings).filter((r): r is number => typeof r === 'number' && r > 0);
        return values.length > 0
            ? parseFloat((values.reduce((a, b) => a + b, 0) / values.length).toFixed(1))
            : 0;
    })();

    const getPosterSrc = (url: string): string | null => {
        if (!url || url.trim() === '') return null;
        if (url.startsWith('http')) return url;
        return `https://image.tmdb.org/t/p/w200${url}`;
    };

    const posterSrc = movie.poster_url ? getPosterSrc(movie.poster_url) : null;

    return (
        <div 
            onClick={() => { hapticFeedback.light(); navigate(`/movie/${movie.id}`); }}
            className="py-2.5 sm:py-3 bg-transparent border-b border-theme-border/30 group hover:bg-theme-surface/50 rounded-2xl transition-all first:border-t-0 last:border-b-0 px-2.5 sm:px-4 cursor-pointer" 
            data-testid="movie-card"
        >
            <div className="flex gap-4 items-center">
                {/* Poster */}
                <Link to={`/movie/${movie.id}`} onClick={(e) => e.stopPropagation()} className="shrink-0 block">
                    {posterSrc ? (
                        <img
                            src={posterSrc}
                            alt={movie.title}
                            className="w-12 h-16 object-cover rounded-lg shadow-sm group-hover:shadow-md transition-shadow"
                            referrerPolicy="no-referrer"
                            loading="lazy"
                        />
                    ) : (
                        <div className="w-12 h-16 bg-theme-base rounded-lg flex items-center justify-center border border-theme-border shadow-sm group-hover:shadow-md transition-shadow">
                            <span className="text-[7px] text-theme-muted font-black uppercase text-center px-0.5 leading-tight">
                                {movie.title.slice(0, 4)}
                            </span>
                        </div>
                    )}
                </Link>

                {/* Info */}
                <div className="flex-1 min-w-0 flex flex-col gap-1">
                    <Link to={`/movie/${movie.id}`} onClick={(e) => e.stopPropagation()}>
                        <h3 className={`font-black text-theme-text leading-tight line-clamp-2 hover:text-theme-primary transition-colors ${isCouchMode ? 'text-2xl' : 'text-sm'}`}>
                            {movie.title}
                        </h3>
                    </Link>
                    <div className="flex items-center gap-2 flex-wrap">
                        <span 
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-black uppercase tracking-wider ${isCouchMode ? 'text-lg' : 'text-[8px] md:text-[9px]'}`}
                            style={{ 
                                backgroundColor: `${pickerColor}15`, 
                                color: pickerColor,
                                border: `1px solid ${pickerColor}30` 
                            }}
                        >
                            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: pickerColor }} />
                            {profile?.name || movie.pickedBy}
                        </span>

                        <span className={`${isCouchMode ? 'text-lg' : 'text-[9px]'} text-theme-muted font-mono uppercase tracking-wider`}>
                            {movie.releaseYear || (movie.date && movie.date !== 'Unknown' ? movie.date.split('-')[0] : '')}
                        </span>

                        {avgRating > 0 && (
                            <span className={`${isCouchMode ? 'text-lg' : 'text-[10px]'} font-mono font-bold text-amber-400 flex items-center gap-1`}>
                                <Star 
                                    size={isCouchMode ? 18 : 10} 
                                    className="text-amber-400 fill-amber-400" 
                                />
                                {avgRating}
                            </span>
                        )}

                        {movie.status === 'wishlist' && (
                            <span className={`${isCouchMode ? 'text-sm px-3 py-1' : 'text-[8px] px-1.5 py-0.5'} font-black uppercase tracking-wider rounded border border-amber-500/30 text-amber-400 bg-amber-500/10`}>
                                Queue
                            </span>
                        )}
                    </div>
                </div>

                {/* Trailer Button */}
                {movie.trailerKey && !isCouchMode && (
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            hapticFeedback.medium();
                            openTrailer(movie);
                        }}
                        className="shrink-0 flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-600/10 hover:bg-red-600/20 text-red-500 hover:text-red-400 text-[10px] font-black uppercase tracking-wider transition-colors touch-manipulation"
                        title="Watch Trailer"
                    >
                        <Youtube size={12} className="fill-current" />
                        <span className="hidden sm:inline">Trailer</span>
                    </button>
                )}

                {/* Subtle right chevron on hover */}
                {!isCouchMode && (
                    <div className="shrink-0 text-theme-muted group-hover:text-theme-primary group-hover:translate-x-0.5 transition-all pr-2">
                        <ChevronRight size={16} />
                    </div>
                )}
            </div>
        </div>
    );
}, (prevProps, nextProps) => {
    return (
        prevProps.movie === nextProps.movie &&
        prevProps.theme === nextProps.theme &&
        prevProps.isCouchMode === nextProps.isCouchMode
    );
});

export const MovieListRow: React.FC<MovieListRowProps> = ({ movie }) => {
    const { profiles, markWatched } = useData();
    const { theme } = useTheme();
    const getThemeText = useThemeText();
    const location = useLocation();
    const isCouchMode = isCouchModeEnabled(location.search);

    return (
        <MovieListRowInner 
            movie={movie} 
            profiles={profiles} 
            markWatched={markWatched} 
            theme={theme} 
            getThemeText={getThemeText} 
            isCouchMode={isCouchMode} 
        />
    );
};
