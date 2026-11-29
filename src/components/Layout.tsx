import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { CurrentTurn } from './CurrentTurn';
import { useData } from '../contexts/DataContext';
import { useTheme } from '../contexts/ThemeContext';
import { Clapperboard, History, Settings, Trophy } from 'lucide-react';
import { hapticFeedback } from '../utils/haptics';
import { PWAStatusBar } from './PWAStatusBar';
import { PulseNotification } from './PulseNotification';
import { getThemeText } from '../utils/themeDictionary';
import { IOSInstallPrompt } from './IOSInstallPrompt';

export function Layout({ children }: { children: React.ReactNode }) {
  const { isLocalMode, syncStatus, pulseEvent, authError } = useData();
  const { theme } = useTheme();
  const location = useLocation();

  return (
    <div className="min-h-screen flex flex-col relative overflow-x-hidden transition-colors duration-700" data-testid="app-ready">
      {/* Global SVG Gradients */}
      <svg width="0" height="0" className="absolute pointer-events-none" aria-hidden="true">
        <defs>
          <linearGradient id="halfStarDetail" x1="0" x2="100%" y1="0" y2="0">
            <stop offset="50%" stopColor="#fbbf24" /> {/* amber-400 */}
            <stop offset="50%" stopColor="transparent" />
          </linearGradient>
        </defs>
      </svg>
      
      <PulseNotification event={pulseEvent} />
      {theme === 'modern-pinnacle' && (
        <div className="fixed inset-0 pointer-events-none z-0">
          <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-500/10 blur-[120px] rounded-full" />
          <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-violet-500/10 blur-[120px] rounded-full" />
        </div>
      )}
      {theme === 'modern-luminous' && (
        <div className="fixed inset-0 pointer-events-none z-0">
          <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-500/5 blur-[120px] rounded-full" />
          <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-emerald-500/5 blur-[120px] rounded-full" />
        </div>
      )}

      {isLocalMode && (
        <div className="bg-red-500 text-white text-[10px] font-black uppercase tracking-[0.2em] text-center py-2 px-4 shadow-xl z-50 relative animate-pulse">
          <span>⚠️ Local Mode: {authError ? authError.message : 'Check Firebase Keys & Enable Anonymous Auth'}</span>
        </div>
      )}

      <PWAStatusBar />

      <header className="sticky top-0 z-40 bg-theme-base/95 backdrop-blur-xl border-b border-theme-border/25 pt-safe">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-2 px-3.5 py-2.5 sm:px-5 sm:py-3.5">
          <Link to="/" className="flex items-center gap-2.5 min-w-0 group">
            <h1 className="text-base sm:text-xl font-black tracking-tighter text-theme-primary transition-transform group-hover:scale-[1.01] truncate">
              {getThemeText(theme, 'appTitle')}
            </h1>
            <span className={`hidden lg:inline-flex px-2.5 py-0.5 rounded-lg text-[10px] font-bold uppercase tracking-wider shrink-0 ${
              syncStatus === 'synced' ? 'bg-emerald-500/10 text-emerald-400' :
              syncStatus === 'syncing' ? 'bg-blue-500/10 text-blue-400' :
              syncStatus === 'offline' ? 'bg-amber-500/10 text-amber-400' :
              'bg-theme-border/40 text-theme-muted'
            }`}>
              {syncStatus === 'synced' ? 'Synced' : syncStatus === 'syncing' ? 'Syncing' : syncStatus === 'offline' ? 'Offline' : 'Local'}
            </span>
          </Link>

          {/* Desktop Inline Tabs */}
          <nav className="hidden md:flex items-center gap-1" aria-label="Primary navigation">
            <Link
              to="/"
              onClick={() => hapticFeedback.light()}
              aria-current={location.pathname === '/' && !location.search.includes('tab=history') ? 'page' : undefined}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                location.pathname === '/' && !location.search.includes('tab=history')
                  ? 'bg-theme-primary/15 text-theme-primary border-theme-primary/30 shadow-sm'
                  : 'border-transparent text-theme-muted hover:text-theme-text hover:bg-theme-surface/80'
              }`}
            >
              <Clapperboard size={15} />
              <span>Up Next</span>
            </Link>
            <Link
              to="/?tab=history"
              onClick={() => hapticFeedback.light()}
              aria-current={location.pathname === '/' && location.search.includes('tab=history') ? 'page' : undefined}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                location.pathname === '/' && location.search.includes('tab=history')
                  ? 'bg-theme-primary/15 text-theme-primary border-theme-primary/30 shadow-sm'
                  : 'border-transparent text-theme-muted hover:text-theme-text hover:bg-theme-surface/80'
              }`}
            >
              <History size={15} />
              <span>History</span>
            </Link>
            <Link
              to="/stats?tab=wrapped"
              onClick={() => hapticFeedback.light()}
              aria-current={location.pathname === '/stats' && location.search.includes('tab=wrapped') ? 'page' : undefined}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                location.pathname === '/stats' && location.search.includes('tab=wrapped')
                  ? 'bg-theme-primary/15 text-theme-primary border-theme-primary/30 shadow-sm'
                  : 'border-transparent text-theme-muted hover:text-theme-text hover:bg-theme-surface/80'
              }`}
            >
              <Trophy size={15} />
              <span>Stats</span>
            </Link>
            <Link
              to="/stats"
              onClick={() => hapticFeedback.light()}
              aria-current={location.pathname === '/stats' && !location.search.includes('tab=wrapped') ? 'page' : undefined}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                location.pathname === '/stats' && !location.search.includes('tab=wrapped')
                  ? 'bg-theme-primary/15 text-theme-primary border-theme-primary/30 shadow-sm'
                  : 'border-transparent text-theme-muted hover:text-theme-text hover:bg-theme-surface/80'
              }`}
            >
              <Settings size={15} />
              <span>Settings</span>
            </Link>
          </nav>

          {/* Turn + Add right inside the single top bar */}
          <div className="shrink-0">
            <CurrentTurn compact />
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-3.5 sm:px-6 py-2.5 md:py-5 pb-[calc(5.25rem+env(safe-area-inset-bottom,0px))] md:pb-8 pl-safe pr-safe flex flex-col gap-2.5 md:gap-3.5">
        <div className="space-y-2.5 md:space-y-3.5">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Bottom tab navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-theme-base/95 backdrop-blur-xl border-t border-theme-border/40 pb-[env(safe-area-inset-bottom,0px)] shadow-[0_-8px_24px_rgba(0,0,0,0.2)]"
      >
        <div className="grid grid-cols-4 h-15 max-w-lg mx-auto">
          {[
            {
              label: 'Up Next',
              to: '/',
              icon: Clapperboard,
              active: location.pathname === '/' && !location.search.includes('tab=history'),
            },
            {
              label: 'History',
              to: '/?tab=history',
              icon: History,
              active: location.pathname === '/' && location.search.includes('tab=history'),
            },
            {
              label: 'Stats',
              to: '/stats?tab=wrapped',
              icon: Trophy,
              active: location.pathname === '/stats' && location.search.includes('tab=wrapped'),
            },
            {
              label: 'Settings',
              to: '/stats',
              icon: Settings,
              active: location.pathname === '/stats' && !location.search.includes('tab=wrapped'),
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.label}
                to={item.to}
                onClick={() => hapticFeedback.light()}
                aria-current={item.active ? 'page' : undefined}
                className={`relative flex flex-col items-center justify-center gap-1 text-[10px] font-bold transition-colors ${
                  item.active
                    ? 'text-theme-primary'
                    : 'text-theme-muted hover:text-theme-text'
                }`}
              >
                {item.active && (
                  <span className="absolute top-0 inset-x-5 h-0.5 rounded-full bg-theme-primary" />
                )}
                <Icon size={19} strokeWidth={item.active ? 2.4 : 1.9} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      <IOSInstallPrompt />
    </div>
  );
}
