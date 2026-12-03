import React, { useState } from 'react';
import {
  X,
  Download,
  Clock,
  ShieldCheck,
  ChevronDown,
  RefreshCw,
} from 'lucide-react';
import { getAppVersion } from '../utils/version';

interface UpdateModalProps {
  isOpen: boolean;
  onClose: () => void;
  version: string;
  releaseNotes: string;
  percent?: number;
  status: 'idle' | 'checking' | 'available' | 'downloading' | 'downloaded' | 'error' | 'latest';
  onStartDownload: () => void;
  onInstall: () => void;
}

export default function UpdateModal({
  isOpen,
  onClose,
  version,
  releaseNotes,
  percent = 0,
  status,
  onStartDownload,
  onInstall,
}: UpdateModalProps) {
  const [showSnoozeDropdown, setShowSnoozeDropdown] = useState(false);

  if (!isOpen) return null;

  const selectSnoozeOption = (days: number | 'always') => {
    try {
      if (days === 'always') {
        localStorage.setItem('rs_updater_no_recordar_version', version);
      } else {
        const snoozeUntil = Date.now() + days * 24 * 60 * 60 * 1000;
        localStorage.setItem('rs_updater_snoozed_until', snoozeUntil.toString());
      }
    } catch (e) {
      console.error('Error writing updater settings:', e);
    }
    setShowSnoozeDropdown(false);
    onClose();
  };

  const currentLocalVersion = getAppVersion();

  return (
    <div
      id="update-modal-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-fade-in"
    >
      <div
        id="update-modal-container"
        className="w-full max-w-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col text-neutral-800 dark:text-neutral-200"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950/50 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-lime-100 dark:bg-lime-950/50 text-lime-700 dark:text-lime-400">
              <Download className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-neutral-900 dark:text-white">
                Actualización Disponible
              </h2>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                Nueva versión para RS Downloader Pro
              </p>
            </div>
          </div>
          {status !== 'downloading' && (
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-800 text-neutral-500 hover:text-neutral-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 flex-1 overflow-y-auto">
          <div className="flex items-center justify-between p-4 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 tabular-nums">
            <div className="space-y-0.5">
              <span className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 block">
                Nueva versión
              </span>
              <h3 className="text-xl font-extrabold text-neutral-900 dark:text-white">v{version}</h3>
            </div>
            <div className="text-right space-y-0.5">
              <span className="text-[11px] font-semibold text-neutral-400 dark:text-neutral-500 block">
                Instalada
              </span>
              <h3 className="text-sm font-bold text-neutral-500 dark:text-neutral-400">
                v{currentLocalVersion}
              </h3>
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="text-xs font-bold text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-lime-600 dark:text-lime-400" />
              Novedades y mejoras
            </h4>
            <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-950/60 border border-neutral-200 dark:border-neutral-800 text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed max-h-40 overflow-y-auto space-y-1.5">
              {releaseNotes.split('\n').map((para, idx) => (
                <p key={idx} className="flex items-start gap-2">
                  <span className="text-lime-600 dark:text-lime-400 font-bold shrink-0">·</span>
                  <span>{para}</span>
                </p>
              ))}
            </div>
          </div>

          {status === 'downloading' && (
            <div className="space-y-2 p-4 rounded-xl bg-lime-50/60 dark:bg-lime-950/20 border border-lime-300/60 dark:border-lime-800/40">
              <div className="flex items-center justify-between text-xs tabular-nums">
                <span className="font-bold text-lime-700 dark:text-lime-400 flex items-center gap-1.5">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  Descargando instalador...
                </span>
                <span className="font-mono font-bold text-lime-700 dark:text-lime-400">
                  {Math.round(percent)}%
                </span>
              </div>
              <div className="w-full bg-neutral-200 dark:bg-neutral-800 h-2 rounded-full overflow-hidden">
                <div
                  className="bg-lime-500 h-full transition-all duration-300 rounded-full"
                  style={{ width: `${percent}%` }}
                />
              </div>
            </div>
          )}

          {status === 'downloaded' && (
            <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/40 flex items-start gap-3 text-xs text-emerald-700 dark:text-emerald-400">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <h5 className="font-bold text-neutral-900 dark:text-white">
                  Actualización lista para instalar
                </h5>
                <p className="text-[11px]">
                  El paquete fue verificado correctamente. Pulsa instalar para reiniciar con la nueva versión.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950/50 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          {status === 'available' ? (
            <>
              <div className="relative w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => setShowSnoozeDropdown(!showSnoozeDropdown)}
                  className="w-full sm:w-auto px-4 py-2 rounded-xl bg-white dark:bg-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-700 border border-neutral-300 dark:border-neutral-700 text-xs font-semibold text-neutral-700 dark:text-neutral-300 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Clock className="w-3.5 h-3.5" />
                  Recordar más tarde
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform ${showSnoozeDropdown ? 'rotate-180' : ''}`}
                  />
                </button>

                {showSnoozeDropdown && (
                  <div className="absolute bottom-full left-0 mb-2 z-50 w-full sm:w-48 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-2xl p-1.5 space-y-0.5 text-xs">
                    <button
                      onClick={() => selectSnoozeOption(1)}
                      className="w-full text-left px-3 py-2 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 font-medium cursor-pointer flex items-center justify-between"
                    >
                      <span>Mañana</span>
                      <span className="text-[10px] text-neutral-500 font-mono">1 día</span>
                    </button>
                    <button
                      onClick={() => selectSnoozeOption(3)}
                      className="w-full text-left px-3 py-2 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 font-medium cursor-pointer flex items-center justify-between"
                    >
                      <span>En 3 días</span>
                      <span className="text-[10px] text-neutral-500 font-mono">72h</span>
                    </button>
                    <button
                      onClick={() => selectSnoozeOption(7)}
                      className="w-full text-left px-3 py-2 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 font-medium cursor-pointer flex items-center justify-between"
                    >
                      <span>En 1 semana</span>
                      <span className="text-[10px] text-neutral-500 font-mono">7 días</span>
                    </button>
                    <div className="border-t border-neutral-200 dark:border-neutral-800 my-1" />
                    <button
                      onClick={() => selectSnoozeOption('always')}
                      className="w-full text-left px-3 py-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 text-red-600 dark:text-red-400 font-medium cursor-pointer"
                    >
                      Omitir esta versión
                    </button>
                  </div>
                )}
              </div>

              <button
                onClick={onStartDownload}
                className="w-full sm:w-auto px-5 py-2 rounded-xl bg-lime-500 hover:bg-lime-400 text-neutral-950 font-extrabold text-xs shadow-sm transition-colors cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                Actualizar Ahora
              </button>
            </>
          ) : status === 'downloaded' ? (
            <button
              onClick={onInstall}
              className="w-full px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-extrabold text-xs shadow-md transition-colors cursor-pointer flex items-center justify-center gap-1.5"
            >
              <RefreshCw className="w-4 h-4" />
              Instalar e Iniciar Ahora
            </button>
          ) : (
            <button
              onClick={onClose}
              className="w-full px-4 py-2 rounded-xl bg-neutral-200 dark:bg-neutral-800 hover:bg-neutral-300 dark:hover:bg-neutral-700 text-xs font-bold text-neutral-700 dark:text-neutral-200 cursor-pointer"
            >
              Cerrar
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
