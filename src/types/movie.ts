export interface FamilyProfile {
  id: string;
  name: string;
  color: string;
}

export interface Movie {
  id: string;
  tmdbId?: string;
  title: string;
  poster_url?: string;
  trailerKey?: string;
  summary?: string;
  status: 'wishlist' | 'watched';
  pickedBy: string;
  date?: string;
  watchHistory?: string[];
  releaseYear?: number;
  genres?: string[];
  ratings: Record<string, number>;
}
export interface PulseEvent {
  type: 'rating' | 'watched' | 'added' | 'status';
  target?: 'tv' | 'mobile' | 'all';
  userName?: string;
  movieTitle?: string;
  message?: string;
  title?: string;
  value?: string | number;
  timestamp: number;
  onAction?: () => void;
}
