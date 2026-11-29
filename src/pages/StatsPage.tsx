import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTheme } from '../contexts/ThemeContext';
import { ThemeSwitcher, themes } from '../components/ThemeSwitcher';
import { UserStatsPanel } from '../components/stats/UserStatsPanel';
import { AboutPanel } from '../components/stats/AboutPanel';
import { SearchPreferencesPanel } from '../components/stats/SearchPreferencesPanel';
import { DataManagementPanel } from '../components/stats/DataManagementPanel';
import { DataStatusPanel } from '../components/stats/DataStatusPanel';
import { WrappedPanel } from '../components/stats/WrappedPanel';
import { DeviceAccessPanel } from '../components/stats/DeviceAccessPanel';
import { Terminal, Copy, Trash2, Settings, Trophy, ChevronDown } from 'lucide-react';
import { ErrorLog } from '../utils/logger';
import { toast } from 'sonner';

export function StatsPage() {
  const { theme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const activeSection: 'settings' | 'wrapped' = location.search.includes('tab=wrapped')
    ? 'wrapped'
    : 'settings';

  return (
    <div className="flex flex-col gap-8 w-full max-w-6xl mx-auto px-1 sm:px-4 py-2 sm:py-5">
      <div className="flex items-center justify-between gap-4 border-b border-theme-border/40 pb-3">
        <div className="flex items-center gap-2.5">
          {activeSection === 'wrapped' ? (
            <Trophy size={20} className="text-theme-primary" />
          ) : (
            <Settings size={20} className="text-theme-primary" />
          )}
          <h2 className="text-xl sm:text-2xl font-black tracking-tight text-theme-text">
            {activeSection === 'wrapped' ? 'Stats & Wrapped' : 'Settings & Access'}
          </h2>
        </div>
        <button
          type="button"
          onClick={() => navigate(activeSection === 'wrapped' ? '/stats' : '/stats?tab=wrapped')}
          className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-theme-muted hover:text-theme-text bg-theme-surface/70 border border-theme-border/60 transition-colors"
        >
          {activeSection === 'wrapped' ? (
            <>
              <Settings size={13} />
              <span>Open Settings</span>
            </>
          ) : (
            <>
              <Trophy size={13} />
              <span>View Stats</span>
            </>
          )}
        </button>
      </div>

      {activeSection === 'wrapped' ? (
        <div className="flex flex-col gap-10">
          <WrappedPanel />
          <UserStatsPanel />
        </div>
      ) : (
        <div className="flex flex-col gap-10">
          <DeviceAccessPanel />

          {/* Theme Picker Section */}
          <section className="space-y-4">
            <div className="flex items-center gap-4">
              <h2 className="text-lg font-black tracking-tight text-theme-text">
                Appearance
              </h2>
              <div className="h-px flex-1 bg-theme-border/30" />
            </div>
            <div className={`bg-theme-surface/40 p-5 sm:p-6 rounded-3xl border border-theme-border shadow-lg ${
              theme === 'modern-pinnacle' ? 'border-white/10 bg-white/[0.02]' : ''
            } ${
              theme === 'modern-luminous' ? 'border-black/5 bg-black/[0.02]' : ''
            }`}>
              <p className="text-xs font-medium text-theme-muted mb-4 px-2">
                Active theme:{' '}
                <span className="text-theme-primary font-bold">
                  {themes.find(t => t.id === theme)?.label ?? theme}
                </span>
              </p>
              <ThemeSwitcher />
            </div>
          </section>

          <SearchPreferencesPanel />
          <DataManagementPanel />

          {/* Collapse rarely needed diagnostics & about details per content-first-noise-reduction */}
          <details className="group bg-theme-surface/30 border border-theme-border/60 rounded-2xl p-4">
            <summary className="cursor-pointer list-none flex items-center justify-between text-xs font-bold uppercase tracking-wider text-theme-muted hover:text-theme-text">
              <span>About &amp; System Diagnostics</span>
              <ChevronDown size={15} className="transition-transform group-open:rotate-180" />
            </summary>
            <div className="pt-6 mt-4 border-t border-theme-border/40 flex flex-col gap-8">
              <DataStatusPanel />
              <AboutPanel />

              {(() => {
                let logs: ErrorLog[] = [];
                try {
                  const logsRaw = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('fmn_error_logs') : null;
                  logs = logsRaw ? JSON.parse(logsRaw) : [];
                  if (!Array.isArray(logs)) logs = [];
                } catch {
                  logs = [];
                }

                if (logs.length === 0) return null;

                const copyLogs = async (text: string, label: string) => {
                  try {
                    await navigator.clipboard.writeText(text);
                    toast.success(`${label} copied to clipboard`);
                  } catch {
                    toast.error('Failed to copy to clipboard');
                  }
                };

                return (
                  <section className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-black uppercase tracking-wider text-red-400 flex items-center gap-2">
                        <Terminal size={16} />
                        System Logs ({logs.length})
                      </h3>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => copyLogs(JSON.stringify(logs, null, 2), 'Full log history')}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-theme-primary/10 text-theme-primary text-xs font-bold rounded-xl hover:bg-theme-primary/20 transition-all border border-theme-primary/20"
                        >
                          <Copy size={13} />
                          Copy All
                        </button>
                        <button
                          type="button"
                          onClick={() => { sessionStorage.removeItem('fmn_error_logs'); window.location.reload(); }}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-red-500/10 text-red-400 text-xs font-bold rounded-xl hover:bg-red-500/20 transition-all border border-red-500/20"
                        >
                          <Trash2 size={13} />
                          Clear
                        </button>
                      </div>
                    </div>

                    <div className="space-y-3">
                      {logs.map((log, i) => (
                        <div key={i} className="p-3.5 bg-theme-base/60 border border-theme-border/50 rounded-xl font-mono text-xs group transition-all">
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex-1 space-y-1.5 overflow-hidden">
                              <div className="flex items-center gap-2 text-theme-muted text-[11px]">
                                <span className="text-red-400">#{(logs.length - i).toString().padStart(2, '0')}</span>
                                <span>{new Date(log.timestamp).toLocaleString()}</span>
                              </div>
                              <p className="text-red-400 font-bold break-all">{log.message}</p>
                              {log.args && <p className="text-theme-text opacity-70 break-all">{log.args}</p>}
                            </div>
                            <button
                              type="button"
                              onClick={() => copyLogs(JSON.stringify(log, null, 2), 'Entry')}
                              className="p-1.5 text-theme-muted hover:text-theme-primary transition-colors"
                              title="Copy this entry"
                            >
                              <Copy size={14} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                );
              })()}
            </div>
          </details>
        </div>
      )}
    </div>
  );
}

