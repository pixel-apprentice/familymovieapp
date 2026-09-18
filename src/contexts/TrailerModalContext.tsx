import React, { createContext, useContext, useState, useCallback } from 'react';

export interface TrailerTarget {
  id?: string;
  title: string;
  trailerKey?: string;
  releaseYear?: string | number;
  date?: string;
}

interface TrailerModalContextType {
  openTrailer: (movie: TrailerTarget) => void;
  closeTrailer: () => void;
  isOpen: boolean;
  activeTrailer: TrailerTarget | null;
}

const TrailerModalContext = createContext<TrailerModalContextType | undefined>(undefined);

export function TrailerModalProvider({ children }: { children: React.ReactNode }) {
  const [activeTrailer, setActiveTrailer] = useState<TrailerTarget | null>(null);

  const openTrailer = useCallback((movie: TrailerTarget) => {
    setActiveTrailer(movie);
  }, []);

  const closeTrailer = useCallback(() => {
    setActiveTrailer(null);
  }, []);

  return (
    <TrailerModalContext.Provider
      value={{
        openTrailer,
        closeTrailer,
        isOpen: !!activeTrailer,
        activeTrailer,
      }}
    >
      {children}
    </TrailerModalContext.Provider>
  );
}

export function useTrailerModal() {
  const context = useContext(TrailerModalContext);
  if (!context) {
    throw new Error('useTrailerModal must be used within a TrailerModalProvider');
  }
  return context;
}
