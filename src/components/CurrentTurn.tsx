import React, { useState, useRef, useEffect } from 'react';
import { useData } from '../contexts/DataContext';
import { Plus, ChevronDown, SkipForward, Popcorn } from 'lucide-react';
import { hapticFeedback } from '../utils/haptics';
import { PizzaButton } from './PizzaButton';

interface CurrentTurnProps {
  onOpenAdd?: () => void;
  compact?: boolean;
}

export function CurrentTurn({ onOpenAdd, compact = false }: CurrentTurnProps) {
  const { currentTurnIndex, skipTurn, setTurn, profiles } = useData();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const currentProfile = profiles[currentTurnIndex];
  const currentPicker = currentProfile?.name || 'Family';
  const currentColor = currentProfile?.color || 'currentColor';

  // Close popover on outside click or Escape
  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  const handleOpenAdd = () => {
    hapticFeedback.medium();
    if (onOpenAdd) {
      onOpenAdd();
    } else {
      window.dispatchEvent(new CustomEvent('fmn:shortcut-add'));
    }
  };

  return (
    <div className={`flex items-center gap-1.5 sm:gap-2 ${compact ? '' : 'w-full max-w-6xl mx-auto justify-between px-3 sm:px-4 py-2 bg-theme-surface/60 backdrop-blur-md rounded-2xl border border-theme-border/50'} text-xs relative z-40`}>
      {/* Compact Turn Picker Trigger + Popover */}
      <div className="relative" ref={menuRef}>
        <button
          type="button"
          onClick={() => {
            hapticFeedback.light();
            setMenuOpen(prev => !prev);
          }}
          aria-expanded={menuOpen}
          aria-haspopup="dialog"
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl font-bold text-[11px] sm:text-xs transition-all hover:opacity-90 border whitespace-nowrap"
          style={{
            backgroundColor: `${currentColor}15`,
            color: currentColor,
            borderColor: `${currentColor}35`,
          }}
          title="Change or skip turn"
        >
          <span className="w-2 h-2 rounded-full animate-pulse shrink-0" style={{ backgroundColor: currentColor }} />
          <span className="tracking-tight">{currentPicker}&apos;s Turn</span>
          <ChevronDown size={12} className={`transition-transform ${menuOpen ? 'rotate-180' : ''}`} />
        </button>

        {menuOpen && (
          <div
            role="dialog"
            aria-label="Turn and Movie Night Controls"
            className="absolute right-0 top-full mt-2 w-64 p-3 bg-theme-surface border border-theme-border rounded-2xl shadow-2xl space-y-3 z-50"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-theme-muted">Whose turn is it?</span>
              <button
                type="button"
                onClick={() => {
                  hapticFeedback.medium();
                  skipTurn();
                  setMenuOpen(false);
                }}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-theme-primary hover:underline"
              >
                <SkipForward size={12} />
                Skip Turn
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {profiles.map((profile, index) => {
                const isActive = index === currentTurnIndex;
                return (
                  <button
                    key={profile.id}
                    type="button"
                    onClick={() => {
                      hapticFeedback.light();
                      setTurn(index);
                      setMenuOpen(false);
                    }}
                    className={`flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-bold transition-all border ${
                      isActive
                        ? 'text-white shadow-sm'
                        : 'bg-theme-base/60 text-theme-text border-theme-border/60 hover:border-theme-primary/40'
                    }`}
                    style={isActive ? { backgroundColor: profile.color, borderColor: profile.color } : {}}
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: isActive ? '#fff' : profile.color }}
                    />
                    <span className="truncate">{profile.name}</span>
                  </button>
                );
              })}
            </div>

            <div className="pt-2 border-t border-theme-border/50 flex items-center justify-between gap-2">
              <a
                href="https://requests.guiditta.net"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMenuOpen(false)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-[11px] font-bold text-theme-muted hover:text-indigo-400 bg-theme-base/60 hover:bg-indigo-500/10 border border-theme-border/50 transition-all"
              >
                <Popcorn size={13} />
                <span>Plex Request</span>
              </a>
              <div onClick={() => setMenuOpen(false)}>
                <PizzaButton />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Primary + Add Movie Trigger */}
      <button
        type="button"
        onClick={handleOpenAdd}
        className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-xl bg-theme-primary text-theme-base font-bold text-[11px] sm:text-xs shadow-sm hover:opacity-95 active:scale-95 transition-all whitespace-nowrap shrink-0"
      >
        <Plus size={14} strokeWidth={2.5} />
        <span>Add</span>
      </button>
    </div>
  );
}



