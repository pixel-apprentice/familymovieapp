import React from 'react';
import { FamilyProfile } from '../../contexts/DataContext';
import { LayoutGrid, List, Search, X, WandSparkles } from 'lucide-react';

interface FilterBarProps {
  profiles: FamilyProfile[];
  pickerFilter: string;
  togglePicker: (id: string) => void;
  viewMode: 'grid' | 'list';
  setViewMode: (mode: 'grid' | 'list') => void;
  activeTab: 'up-next' | 'history';
  localQuery: string;
  setLocalQuery: (q: string) => void;
  sortMode: 'recent' | 'title' | 'rating';
  setSortMode: (mode: 'recent' | 'title' | 'rating') => void;
  pickRandom?: () => void;
  itemCount: number;
}

export function FilterBar({
  profiles,
  pickerFilter,
  togglePicker,
  viewMode,
  setViewMode,
  activeTab,
  localQuery,
  setLocalQuery,
  sortMode,
  setSortMode,
  pickRandom,
  itemCount
}: FilterBarProps) {
  return (
    <div className="flex flex-col gap-2 bg-theme-surface/65 backdrop-blur-xl border border-theme-border/50 p-2.5 rounded-2xl shadow-sm mx-auto w-full max-w-6xl">
      {/* Row 1: Search + Smart Pick (on Up Next) + Grid/List */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-theme-muted pointer-events-none" />
          <input
            type="text"
            value={localQuery}
            onChange={(e) => setLocalQuery(e.target.value)}
            placeholder={activeTab === 'up-next' ? `Filter ${itemCount} in Up Next...` : `Search ${itemCount} watched...`}
            aria-label="Filter movies in your library"
            className="w-full pl-8 pr-7 py-2 bg-theme-base/80 border border-theme-border rounded-xl text-xs text-theme-text placeholder:text-theme-muted focus:outline-none focus:border-theme-primary transition-colors"
          />
          {localQuery && (
            <button
              type="button"
              onClick={() => setLocalQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-theme-muted hover:text-theme-text p-0.5"
              aria-label="Clear filter"
            >
              <X size={13} />
            </button>
          )}
        </div>

        {activeTab === 'up-next' && pickRandom && (
          <button
            type="button"
            onClick={pickRandom}
            disabled={itemCount === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-theme-primary/15 text-theme-primary border border-theme-primary/30 hover:bg-theme-primary hover:text-theme-base transition-all disabled:opacity-30 shrink-0"
            title="Pick a random movie from Up Next"
          >
            <WandSparkles size={13} />
            <span className="hidden xs:inline sm:inline">Smart Pick</span>
          </button>
        )}

        <div className="flex items-center gap-0.5 bg-theme-base p-0.5 rounded-xl border border-theme-border shrink-0">
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`p-1.5 rounded-lg transition-all ${viewMode === 'grid' ? 'bg-theme-primary text-theme-base shadow-sm' : 'text-theme-muted hover:text-theme-text'}`}
            aria-label="Grid View"
          >
            <LayoutGrid size={15} />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`p-1.5 rounded-lg transition-all ${viewMode === 'list' ? 'bg-theme-primary text-theme-base shadow-sm' : 'text-theme-muted hover:text-theme-text'}`}
            aria-label="List View"
          >
            <List size={15} />
          </button>
        </div>
      </div>

      {/* Row 2: Member Pills (scrollable) + Pinned Sort Dropdown */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5 min-w-0">
          <button
            type="button"
            onClick={() => togglePicker('all')}
            className={`px-2 sm:px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-bold transition-all shrink-0 ${
              pickerFilter === 'all'
                ? 'bg-theme-primary text-theme-base shadow-sm'
                : 'bg-theme-base text-theme-muted hover:text-theme-text border border-theme-border/60'
            }`}
          >
            All
          </button>

          {profiles.map(p => {
            const isSelected = pickerFilter === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => togglePicker(p.id)}
                className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-bold transition-all shrink-0 border"
                style={
                  isSelected
                    ? { backgroundColor: p.color, borderColor: p.color, color: '#fff' }
                    : { backgroundColor: `${p.color}12`, borderColor: `${p.color}35`, color: p.color }
                }
                title={`Filter by ${p.name}`}
              >
                <span
                  className="hidden sm:inline-block w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: isSelected ? '#fff' : p.color }}
                />
                <span>{p.name}</span>
              </button>
            );
          })}
        </div>

        <select
          value={sortMode}
          onChange={(e) => setSortMode(e.target.value as 'recent' | 'title' | 'rating')}
          aria-label="Sort movies"
          className="bg-theme-base border border-theme-border rounded-lg px-2 py-1 text-xs font-bold text-theme-text focus:outline-none focus:border-theme-primary shrink-0"
        >
          <option value="recent">Recent</option>
          <option value="rating">Top Rated</option>
          <option value="title">A–Z</option>
        </select>
      </div>
    </div>
  );
}
