import React from 'react';
import { Info, SlidersHorizontal, X, Moon, Sun, Minus, Square } from 'lucide-react';
import { SmartModeSettings } from '../types';
import { useTheme } from '../ThemeContext';
import { getAppVersion } from '../utils/version';

interface WindowsTitleBarProps {
  smartMode: SmartModeSettings;
  setShowSmartModeModal: (v: boolean) => void;
  setShowAboutModal: (v: boolean) => void;
  showToast: (msg: string) => void;
}

export default function WindowsTitleBar({
  smartMode,
  setShowSmartModeModal,
  setShowAboutModal,
}: WindowsTitleBarProps) {
  const { theme, toggleTheme } = useTheme();
  const currentVersion = getAppVersion();
  const isElectron =
    typeof window !== 'undefined' && Boolean((window as any).require);

  const sendWindowAction = (action: 'minimize' | 'maximize' | 'close') => {
    try {
      const { ipcRenderer } = (window as any).require('electron');
      ipcRenderer.send('window-action', action);
    } catch (_) {}
  };

  return (
    <header
      className="bg-white dark:bg-neutral-950 border-b border-neutral-200 dark:border-neutral-800/90 px-3 sm:px-5 h-11 flex items-center justify-between gap-4 select-none shrink-0 z-40"
      style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
    >
      {/* Brand Zone */}
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-6 h-6 rounded-md bg-lime-500 flex items-center justify-center text-neutral-950 text-[11px] font-black tracking-tight shrink-0">
          RS
        </div>
        <span className="text-sm font-bold tracking-tight text-neutral-900 dark:text-white whitespace-nowrap truncate">
          RS Downloader Pro
        </span>
        <span className="hidden sm:inline text-[11px] font-mono text-neutral-400 dark:text-neutral-500 tabular-nums whitespace-nowrap shrink-0">
          v{currentVersion}
        </span>
      </div>

      {/* Controls Zone */}
      <div
        className="flex items-center gap-1.5 shrink-0"
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      >
        <button
          id="theme-trigger"
          type="button"
          onClick={toggleTheme}
          className="flex items-center justify-center w-8 h-8 rounded-lg border bg-neutral-50 dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white transition-colors cursor-pointer"
          title={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
        >
          {theme === 'dark' ? (
            <Sun className="w-4 h-4 text-amber-400" />
          ) : (
            <Moon className="w-4 h-4 text-neutral-700" />
          )}
        </button>

        <button
          id="smart-mode-trigger"
          type="button"
          onClick={() => setShowSmartModeModal(true)}
          className={`flex items-center gap-1.5 h-8 px-2.5 sm:px-3 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            smartMode.isEnabled
              ? 'bg-lime-50 dark:bg-lime-950/50 border-lime-500/70 text-lime-700 dark:text-lime-400'
              : 'bg-neutral-50 dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-700 text-neutral-700 dark:text-neutral-200'
          }`}
          title="Ajustes, Modo 1-Clic, Cookies Anti-Bot y Diagnóstico"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">Ajustes</span>
          {smartMode.isEnabled && (
            <span className="hidden md:inline text-[10px] font-mono uppercase opacity-80">
              · 1-Clic
            </span>
          )}
        </button>

        <button
          id="about-trigger"
          type="button"
          onClick={() => setShowAboutModal(true)}
          className="flex items-center justify-center w-8 h-8 rounded-lg border bg-neutral-50 dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white transition-colors cursor-pointer"
          title="Acerca de y actualizaciones"
        >
          <Info className="w-4 h-4" />
        </button>

        {isElectron && (
          <div className="flex items-center ml-2 pl-2 border-l border-neutral-200 dark:border-neutral-800">
            <button
              type="button"
              onClick={() => sendWindowAction('minimize')}
              className="w-9 h-8 flex items-center justify-center text-neutral-500 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-900 dark:hover:text-white rounded-md transition-colors cursor-pointer"
              title="Minimizar"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => sendWindowAction('maximize')}
              className="w-9 h-8 flex items-center justify-center text-neutral-500 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-900 dark:hover:text-white rounded-md transition-colors cursor-pointer"
              title="Maximizar / Restaurar"
            >
              <Square className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => sendWindowAction('close')}
              className="w-9 h-8 flex items-center justify-center text-neutral-500 dark:text-neutral-400 hover:bg-red-600 hover:text-white rounded-md transition-colors cursor-pointer"
              title="Cerrar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
