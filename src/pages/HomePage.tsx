import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { SearchPanel } from '../components/SearchPanel';
import { PendingRatingShelf } from '../components/PendingRatingShelf';
import { MovieList } from '../components/MovieList';
import { useLocation, useNavigate } from 'react-router-dom';

export function HomePage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [initialSearchQuery, setInitialSearchQuery] = useState('');

  useEffect(() => {
    const handleOpenAdd = (e: Event) => {
      const customEvent = e as CustomEvent<{ query?: string }>;
      setInitialSearchQuery(customEvent.detail?.query || '');
      setIsAddOpen(true);
    };
    window.addEventListener('fmn:shortcut-add', handleOpenAdd);
    return () => window.removeEventListener('fmn:shortcut-add', handleOpenAdd);
  }, []);

  useEffect(() => {
    if (!isAddOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsAddOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isAddOpen]);

  // Handle PWA shortcut deep links: /?action=random or /?action=add
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const action = params.get('action');
    if (!action) return;

    navigate('/', { replace: true });

    if (action === 'random') {
      window.dispatchEvent(new CustomEvent('fmn:shortcut-random'));
    } else if (action === 'add') {
      setIsAddOpen(true);
    }
  }, [location.search, navigate]);

  return (
    <>
      <PendingRatingShelf />
      <MovieList
        onOpenAdd={(q) => {
          setInitialSearchQuery(q || '');
          setIsAddOpen(true);
        }}
      />

      <AnimatePresence>
        {isAddOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsAddOpen(false)}
            className="fixed inset-0 z-50 flex items-start justify-center p-3 sm:p-6 pt-12 sm:pt-16 bg-black/65 backdrop-blur-sm overflow-y-auto"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.18 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-3xl"
            >
              <SearchPanel
                initialQuery={initialSearchQuery}
                onClose={() => setIsAddOpen(false)}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
