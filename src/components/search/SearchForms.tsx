import React, { useRef, useEffect } from 'react';
import { motion } from 'motion/react';
import { useTheme } from '../../contexts/ThemeContext';
import { hapticFeedback } from '../../utils/haptics';
import { Search, Sparkles, X } from 'lucide-react';

interface SearchFormsProps {
  query: string;
  setQuery: (query: string) => void;
  vibe: string;
  setVibe: (vibe: string) => void;
  loading: boolean;
  handleSearch: (e: React.FormEvent) => void;
  handleVibeSearch: (e: React.FormEvent) => void;
  handleRecommend: () => void;
  onFocusShortcut?: () => void;
}

export function SearchForms({
  query,
  setQuery,
  loading,
  handleSearch,
  handleRecommend
}: Omit<SearchFormsProps, 'vibe' | 'setVibe' | 'handleVibeSearch'>) {
  const { theme } = useTheme();
  const inputRef = useRef<HTMLInputElement>(null);

  // Focus shortcut listener: /?action=add triggers this via custom event
  useEffect(() => {
    const handleShortcutAdd = () => {
      if (inputRef.current) {
        inputRef.current.focus();
        inputRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    };
    window.addEventListener('fmn:shortcut-add', handleShortcutAdd);
    return () => window.removeEventListener('fmn:shortcut-add', handleShortcutAdd);
  }, []);

  return (
    <div className="flex items-center gap-2 w-full">
      <form onSubmit={handleSearch} className="flex-1 flex relative items-center">
        <Search size={16} className="absolute left-3.5 text-theme-muted pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search movies..."
          onFocus={(e) => {
            setTimeout(() => {
              e.target.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 300);
          }}
          className={`w-full bg-theme-base/80 border border-theme-border/70 rounded-xl pl-10 ${query ? 'pr-20' : 'pr-3'} py-2.5 text-base sm:text-sm text-theme-text placeholder:text-theme-muted/60 focus:outline-none focus:border-theme-primary focus:ring-2 focus:ring-theme-primary/20 transition-all shadow-inner`}
        />
        
        <div className="absolute right-2 flex items-center gap-1">
          {query && (
            <>
              <button
                type="button"
                onClick={() => { setQuery(''); inputRef.current?.focus(); }}
                className="p-1 text-theme-muted hover:text-theme-text rounded-md"
                title="Clear text"
              >
                <X size={14} />
              </button>

              <motion.button
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                whileTap={{ scale: 0.95 }}
                type="submit"
                disabled={loading || !query.trim()}
                onClick={() => hapticFeedback.light()}
                className="px-2.5 py-1 bg-theme-primary text-theme-base font-black rounded-lg hover:opacity-90 transition-opacity disabled:opacity-30 uppercase text-[9px] tracking-wider shrink-0"
              >
                Find
              </motion.button>
            </>
          )}
        </div>
      </form>

      <motion.button
        whileTap={{ scale: 0.95 }}
        onClick={() => { hapticFeedback.medium(); handleRecommend(); }}
        disabled={loading}
        className="px-3.5 py-2.5 bg-theme-surface hover:bg-theme-base border border-theme-border/70 text-theme-text font-black rounded-xl hover:border-theme-primary/40 transition-all disabled:opacity-30 shadow-sm uppercase text-[10px] tracking-wider flex items-center justify-center gap-1.5 shrink-0"
        title="Get Gemini recommendations"
      >
        <Sparkles size={13} className="text-amber-400" />
        <span className="hidden sm:inline">AI Ideas</span>
      </motion.button>
    </div>
  );
}