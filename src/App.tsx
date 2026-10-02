import React from 'react';
import { BrowserRouter, Routes, Route, useLocation, useNavigate, Navigate } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AnimatePresence, motion } from 'motion/react';
import { ThemeProvider } from './contexts/ThemeContext';
import { DataProvider, useData } from './contexts/DataContext';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ModalProvider } from './contexts/ModalContext';
import { SettingsProvider } from './contexts/SettingsContext';
import { Modal } from './components/Modal';
import { TrailerModal } from './components/TrailerModal';
import { TrailerModalProvider } from './contexts/TrailerModalContext';
import { Layout } from './components/Layout';
import { logger } from './utils/logger';
import { HomePage } from './pages/HomePage';
import { StatsPage } from './pages/StatsPage';
import { MovieDetailPage } from './pages/MovieDetailPage';
import { CouchPage } from './pages/CouchPage';
import { useDatabaseSeed } from './hooks/useDatabaseSeed';
import { isCouchModeEnabled, enableCouchMode, clearCouchMode } from './utils/isCouchMode';
import { useCouchNavigationSync } from './hooks/useCouchNavigationSync';

function SecurityGateway({ children }: { children: React.ReactNode }) {
  const [isAuthorized, setIsAuthorized] = React.useState(() => {
    // 1. Check if we have a valid invite code from a previous visit
    const inviteMatch = localStorage.getItem('fmn_invite_code') === (import.meta.env.VITE_FAMILY_INVITE_CODE || 'familypizza');
    if (inviteMatch) return true;

    // 2. AUTO-AUTHORIZE TVS: Hardware TVs/Chromecasts aren't browsers-of-opportunity.
    // This allows the receiver to boot instantly without a keyboard.
    if (isCouchModeEnabled(window.location.search)) {
      return true;
    }

    return false;
  });
  const [code, setCode] = React.useState('');
  const [error, setError] = React.useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  React.useEffect(() => {
    const params = new URLSearchParams(location.search);
    const inviteCode = params.get('invite');
    const validCode = import.meta.env.VITE_FAMILY_INVITE_CODE || 'familypizza';
    
    // If we detect the invite link on THIS visit, allow access and save it locally.
    if (inviteCode === validCode) {
      localStorage.setItem('fmn_invite_code', inviteCode);
      setIsAuthorized(true);
      
      // Clean up the URL quietly without reloading
      navigate(location.pathname, { replace: true });
    }
  }, [location, navigate]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validCode = import.meta.env.VITE_FAMILY_INVITE_CODE || 'familypizza';
    if (code.trim().toLowerCase() === validCode.toLowerCase()) {
      localStorage.setItem('fmn_invite_code', validCode);
      setIsAuthorized(true);
      setError(false);
    } else {
      setError(true);
    }
  };

  if (!isAuthorized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-theme-base font-['Outfit'] select-none">
        <div className="flex flex-col items-center gap-8 text-center p-6 w-full max-w-sm">
          <div className="relative">
            <div className="w-24 h-24 rounded-full bg-theme-primary/5 flex items-center justify-center text-5xl border border-theme-primary/10">
              🔒
            </div>
          </div>
          <div className="flex flex-col items-center gap-2">
            <h1 className="text-2xl font-black tracking-[0.3em] uppercase text-theme-primary opacity-50">
              Access Denied
            </h1>
            <p className="text-sm font-medium text-theme-muted">
              This is a private family application. Enter the family invite code to authorize this device:
            </p>
          </div>
          
          <form onSubmit={handleSubmit} className="w-full space-y-4">
            <div className="relative">
              <input
                type="text"
                placeholder="Invite code..."
                value={code}
                onChange={(e) => {
                  setCode(e.target.value);
                  if (error) setError(false);
                }}
                className={`w-full px-4 py-3 bg-theme-surface/50 border ${error ? 'border-red-500' : 'border-theme-border/60'} rounded-2xl text-center text-sm font-semibold tracking-wider text-theme-text placeholder-theme-muted/50 focus:outline-none focus:border-theme-primary transition-all`}
              />
              {error && (
                <p className="text-[10px] text-red-500 font-bold uppercase tracking-wider mt-2">
                  Incorrect invite code
                </p>
              )}
            </div>
            <button
              type="submit"
              className="w-full py-3 bg-theme-primary text-theme-base rounded-2xl text-xs font-black uppercase tracking-widest hover:opacity-90 transition-opacity active:scale-[0.98]"
            >
              Authorize Device
            </button>
          </form>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

function AppContent() {
  useDatabaseSeed();
  const { loading: authLoading } = useAuth();
  const { isInitializing, couchState, pushPulseEvent } = useData();
  const location = useLocation();
  const navigate = useNavigate();
  const lastSyncTimestampRef = React.useRef(0);

  const isCouchMode = isCouchModeEnabled(location.search);

  // Handle Couch Mode persistence side effects
  React.useEffect(() => {
    if (location.search.includes('exit_couch=true')) {
      clearCouchMode();
    } else if (location.pathname.startsWith('/tv')) {
      enableCouchMode();
    }
  }, [location.search, location.pathname]);

  // THE CAST RECEIVER BOOT HAS MOVED TO index.html for zero-latency startup.
  // This allows the TV to check-in with the phone before React even mounts.

  // Global Sync Listener for TV - Extracted to Custom Hook for maintainability
  useCouchNavigationSync(isCouchMode, couchState);

  // PWA Update Cinematic Notification
  React.useEffect(() => {
    const handleUpdate = () => {
      pushPulseEvent({
        type: 'status',
        target: 'all',
        title: 'System Update',
        message: 'A new version of Family Movie Night is ready. Click to update!',
        onAction: () => {
          logger.log('[PWA] User triggered update reload.');
          window.location.reload();
        }
      });
    };
    window.addEventListener('fmn:pwa-update-available', handleUpdate);
    return () => window.removeEventListener('fmn:pwa-update-available', handleUpdate);
  }, [pushPulseEvent]);

  const isBooting = authLoading || isInitializing;

  if (isBooting) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-theme-base font-['Outfit'] select-none">
        <div className="flex flex-col items-center gap-8">
          <div className="relative">
            <div className="w-24 h-24 rounded-full bg-theme-primary/10 flex items-center justify-center text-5xl shadow-[0_0_50px_rgba(var(--color-primary),0.2)] animate-pulse border border-theme-primary/20">
              🍕
            </div>
            <div className="absolute inset-0 w-24 h-24 border-4 border-theme-primary border-t-transparent rounded-full animate-spin opacity-40" />
          </div>
          <div className="flex flex-col items-center gap-2">
            <h1 className="text-2xl font-black tracking-[0.3em] uppercase text-theme-primary">
              Pizza Movie Night
            </h1>
            <div className="h-1 w-12 bg-theme-primary/20 rounded-full overflow-hidden">
               <div className="h-full bg-theme-primary animate-[shimmer_2s_infinite] w-full" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <Layout>
      <AnimatePresence mode="wait" initial={false}>
        <div key={location.pathname} style={{ display: 'contents' }}>
        <Routes location={location}>
          <Route path="/" element={
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2, ease: 'easeInOut' }}
            >
              <HomePage />
            </motion.div>
          } />
          <Route path="/stats" element={
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.22, ease: 'easeInOut' }}
            >
              <StatsPage />
            </motion.div>
          } />
          <Route path="/movie/:id" element={
            <motion.div
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 40 }}
              transition={{ duration: 0.28, ease: [0.32, 0.72, 0, 1] }}
            >
              <MovieDetailPage />
            </motion.div>
          } />

          {/* TV Routes — no transitions on TV to avoid layout shift */}
          <Route path="/couch" element={<Navigate to="/tv" replace />} />
          <Route path="/tv" element={<CouchPage />} />
          <Route path="/tv/movie/:id" element={<MovieDetailPage />} />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </div>
      </AnimatePresence>
      <Modal />
      <TrailerModal />
    </Layout>
  );
}

export default function App() {
  const isCouchMode = isCouchModeEnabled();

  return (
    <BrowserRouter>
      <ThemeProvider>
        <SecurityGateway>
          <AuthProvider>
            <ModalProvider>
              <SettingsProvider>
                <DataProvider>
                  <TrailerModalProvider>
                    <AppContent />
                    {!isCouchMode && <Toaster position="top-center" richColors />}
                  </TrailerModalProvider>
                </DataProvider>
              </SettingsProvider>
            </ModalProvider>
          </AuthProvider>
        </SecurityGateway>
      </ThemeProvider>
    </BrowserRouter>
  );
}
