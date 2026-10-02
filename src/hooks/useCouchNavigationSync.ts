import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { CouchState } from '../types/movie';
import { logger } from '../utils/logger';

/**
 * Handles synchronizing the TV's router with the phone's CouchState.
 */
export function useCouchNavigationSync(isCouchMode: boolean, couchState: CouchState | null) {
  const location = useLocation();
  const navigate = useNavigate();
  const lastSyncTimestampRef = useRef(0);

  useEffect(() => {
    if (!isCouchMode || !couchState || couchState.timestamp <= lastSyncTimestampRef.current) {
      return;
    }

    lastSyncTimestampRef.current = couchState.timestamp;

    if (!couchState.path) return;

    // 1. Normalize and validate incoming path to supported TV routes
    let targetPath: string | null = null;
    if (couchState.path === '/' || couchState.path === '/couch') {
      targetPath = '/tv';
    } else if (couchState.path.startsWith('/movie/')) {
      targetPath = `/tv${couchState.path}`;
    } else {
      return; // Ignore phone-only routes (e.g., /stats, /search)
    }

    // 2. Guard: Never interrupt active movie playback on TV with home navigation from a phone
    const isTvShowingMovie = location.pathname.startsWith('/tv/movie/');
    const isTargetHome = targetPath === '/tv';
    if (isTvShowingMovie && isTargetHome) {
      return;
    }

    // 3. Skip if already on target path
    if (location.pathname === targetPath) {
      return;
    }

    logger.log("[Couch Mode] Syncing navigation to:", targetPath);
    navigate(targetPath, { replace: true });
  }, [isCouchMode, couchState, location.pathname, navigate]);
}
