import React, { createContext, useContext, useMemo } from 'react';
import { useFirebaseData } from './useFirebaseData';

import { FamilyProfile, Movie, PulseEvent } from '../types/movie';
export type { FamilyProfile, Movie, PulseEvent };

interface DataContextType {
  movies: Movie[];
  profiles: FamilyProfile[];
  currentTurnIndex: number;
  isLocalMode: boolean;
  isInitializing: boolean;
  initializationError: string | null;
  syncStatus: 'synced' | 'syncing' | 'offline' | 'local-only';
  authError: Error | null;
  addMovie: (movie: Omit<Movie, 'id'> & { id?: string }) => Promise<void>;
  updateMovie: (id: string, updates: Partial<Movie>) => Promise<void>;
  removeMovie: (id: string) => Promise<void>;
  markWatched: (id: string) => Promise<void>;
  recordRewatch: (id: string, rewatchDate?: string) => Promise<{ alreadyRecorded: boolean }>;
  skipTurn: () => Promise<void>;
  setTurn: (index: number) => Promise<void>;
  updateProfiles: (profiles: FamilyProfile[]) => Promise<void>;
  refreshMetadata: (forceAll?: boolean) => Promise<void>;
  pulseEvent: PulseEvent | null;
  pushPulseEvent: (event: Omit<PulseEvent, 'timestamp'>) => Promise<void>;
}

const DataContext = createContext<DataContextType | undefined>(undefined);

export function DataProvider({ children }: { children: React.ReactNode }) {

  const {
    movies,
    profiles,
    currentTurnIndex,
    isLocalMode,
    syncStatus,
    addMovie,
    updateMovie,
    removeMovie,
    markWatched,
    recordRewatch,
    skipTurn,
    setTurn,
    updateProfiles,
    refreshMetadata,
    pulseEvent,
    pushPulseEvent,
    clearData,
    isInitializing,
    initializationError,
    authError
  } = useFirebaseData();

  const value = useMemo(() => ({
    movies,
    profiles,
    currentTurnIndex,
    isLocalMode,
    isInitializing,
    initializationError,
    syncStatus,
    pulseEvent,
    addMovie,
    updateMovie,
    removeMovie,
    markWatched,
    recordRewatch,
    skipTurn,
    pushPulseEvent,
    setTurn,
    updateProfiles,
    clearData,
    authError
  }), [movies, profiles, currentTurnIndex, isLocalMode, isInitializing, initializationError, syncStatus, pulseEvent, addMovie, updateMovie, removeMovie, markWatched, recordRewatch, skipTurn, pushPulseEvent, setTurn, updateProfiles, clearData, authError]);

  return (
    <DataContext.Provider value={value}>
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const context = useContext(DataContext);
  if (context === undefined) {
    throw new Error('useData must be used within a DataProvider');
  }
  return context;
}
