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


function AppContent() {
  const { loading: authLoading } = useAuth();
  const { isInitializing, initializationError, pushPulseEvent } = useData();
  const location = useLocation();

  // PWA Update Notification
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

  if (initializationError) return <main className="min-h-screen flex items-center justify-center bg-theme-base text-theme-text px-6">
    <section className="max-w-sm space-y-5 text-center">
      <div className="text-5xl" aria-hidden="true">🍕</div>
      <h1 className="text-2xl font-bold">Your movie list is taking too long</h1>
      <p role="alert">{initializationError}</p>
      <button className="w-full rounded-xl p-3 bg-theme-primary text-theme-base font-bold" onClick={() => window.location.reload()}>Reload movie list</button>
    </section>
  </main>;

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
  return (
    <BrowserRouter>
      <ThemeProvider>
          <AuthProvider>
            <ModalProvider>
              <SettingsProvider>
                <DataProvider>
                  <TrailerModalProvider>
                    <AppContent />
                    <Toaster position="top-center" richColors />
                  </TrailerModalProvider>
                </DataProvider>
              </SettingsProvider>
            </ModalProvider>
          </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}
