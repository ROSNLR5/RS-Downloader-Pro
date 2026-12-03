/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { DownloadTask } from '../types';
import {
  Play,
  Pause,
  Trash2,
  Music,
  Film,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  FolderOpen,
  Download,
  ExternalLink,
  Copy,
} from 'lucide-react';

interface DownloadItemProps {
  key?: React.Key;
  task: DownloadTask;
  onPause: (id: string) => void;
  onResume: (id: string) => void;
  onRemove: (id: string) => void;
  onRetry?: (id: string) => void;
  onForceStart?: (id: string) => void;
  destFolder?: string;
}

export default function DownloadItem({
  task,
  onPause,
  onResume,
  onRemove,
  onRetry,
  onForceStart,
  destFolder,
}: DownloadItemProps) {
  const {
    id,
    jobId,
    metadata,
    selectedFormat,
    status,
    progress,
    downloadedBytes,
    totalBytes,
    currentSpeedMbps,
    etaSeconds,
    phaseMessage,
    errorMessage,
    outputPath,
    readyForBrowserDownload,
  } = task;

  const formatBytes = (bytes: number): string => {
    if (!bytes || bytes <= 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.min(sizes.length - 1, Math.floor(Math.log(bytes) / Math.log(k)));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const formatEta = (seconds: number): string => {
    if (!seconds || seconds <= 0) return '0s';
    if (seconds < 60) return `${Math.ceil(seconds)}s`;
    const mins = Math.floor(seconds / 60);
    const secs = Math.ceil(seconds % 60);
    return `${mins}m ${secs}s`;
  };

  const getSourceLabel = () => {
    const map: Record<string, string> = {
      youtube: 'YouTube',
      tiktok: 'TikTok',
      instagram: 'Instagram',
      twitter: 'X / Twitter',
      facebook: 'Facebook',
      twitch: 'Twitch',
      vimeo: 'Vimeo',
      soundcloud: 'SoundCloud',
      generic: 'Web',
    };
    return map[metadata.source] || 'Web';
  };

  const isScheduled = Boolean(task.scheduledTime && task.scheduledTime > Date.now());
  const timeLeftSec = task.scheduledTime ? Math.max(0, Math.ceil((task.scheduledTime - Date.now()) / 1000)) : 0;
  const activeJobId = jobId || id;
  const isActiveProgress = ['downloading', 'merging', 'processing', 'analyzing'].includes(status);

  const getStatusLabel = () => {
    if (isScheduled) return `Programada (${timeLeftSec}s)`;
    if (status === 'completed') return 'Completada';
    if (status === 'paused') return 'Pausada';
    if (status === 'failed') return 'Error';
    if (status === 'analyzing') return 'Analizando...';
    if (status === 'merging') return 'Fusionando...';
    if (status === 'processing') return 'FFmpeg...';
    if (status === 'queued') return 'En cola';
    return 'Descargando';
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(metadata.url);
      window.dispatchEvent(new CustomEvent('show_rs_toast', { detail: 'Enlace copiado al portapapeles.' }));
    } catch {
      window.dispatchEvent(new CustomEvent('show_rs_toast', { detail: 'No se pudo copiar el enlace.' }));
    }
  };

  const handleOpenFile = async () => {
    if (!outputPath) return;
    window.dispatchEvent(new CustomEvent('show_rs_toast', { detail: 'Abriendo archivo en tu reproductor...' }));
    try {
      await fetch('/api/open-file', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filePath: outputPath }),
      });
    } catch (e) {
      console.error('Failed to open file:', e);
    }
  };

  const handleOpenFolder = async () => {
    const folder = destFolder || 'Downloads';
    window.dispatchEvent(
      new CustomEvent('show_rs_toast', { detail: `Abriendo ubicación: ${outputPath || folder}` })
    );
    try {
      await fetch('/api/open-folder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: folder, filePath: outputPath }),
      });
    } catch (e) {
      console.error('Failed to open folder:', e);
    }
  };

  return (
    <div
      id={`task-card-${id}`}
      className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-3 sm:p-3.5 transition-colors duration-150 hover:border-neutral-300 dark:hover:border-neutral-700 flex flex-col sm:flex-row gap-3 sm:gap-3.5 items-stretch sm:items-center"
    >
      {/* Top / Left Info Row */}
      <div className="flex flex-row gap-3 items-center flex-1 min-w-0">
        {/* Thumbnail */}
        <div className="relative shrink-0 w-20 h-12 sm:w-24 sm:h-14 bg-neutral-100 dark:bg-neutral-950 rounded-lg overflow-hidden border border-neutral-200 dark:border-neutral-800 flex items-center justify-center">
          {metadata.thumbnailUrl ? (
            <img
              src={metadata.thumbnailUrl}
              alt={metadata.title}
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="text-neutral-400">
              {selectedFormat.type === 'audio' ? <Music className="w-5 h-5" /> : <Film className="w-5 h-5" />}
            </div>
          )}
          <span className="absolute bottom-0.5 right-0.5 bg-black/80 px-1 py-0.5 rounded text-[9px] font-mono text-white tabular-nums leading-none">
            {metadata.durationString || '--:--'}
          </span>
        </div>

        {/* Center Details */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2 mb-0.5">
            <div className="flex items-center gap-1.5 text-[11px] text-neutral-500 dark:text-neutral-400 font-mono truncate">
              <span className="font-bold text-neutral-700 dark:text-neutral-200">{getSourceLabel()}</span>
              <span>·</span>
              <span className="font-semibold text-neutral-700 dark:text-neutral-300 truncate">
                {selectedFormat.qualityLabel}
              </span>
              <span>·</span>
              <span className="uppercase">{selectedFormat.format}</span>
              {task.downloadSubtitles && (
                <>
                  <span className="hidden md:inline">·</span>
                  <span className="hidden md:inline">Subs</span>
                </>
              )}
            </div>
            <span
              className={`text-[11px] font-semibold shrink-0 tabular-nums whitespace-nowrap ${
                status === 'completed'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : status === 'failed'
                    ? 'text-red-600 dark:text-red-400'
                    : status === 'merging' || status === 'processing'
                      ? 'text-sky-600 dark:text-sky-400'
                      : status === 'downloading'
                        ? 'text-lime-700 dark:text-lime-400'
                        : 'text-neutral-600 dark:text-neutral-400'
              }`}
            >
              {getStatusLabel()}
            </span>
          </div>

          <h3 className="text-xs sm:text-sm font-bold text-neutral-900 dark:text-white truncate" title={metadata.title}>
            {metadata.title}
          </h3>
          <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
            {metadata.author}
            {task.trimmedRange ? ` · Recorte ${task.trimmedRange.start}-${task.trimmedRange.end}` : ''}
            {task.reframingOutput && task.reframingOutput !== 'none' ? ` · Vertical 9:16` : ''}
            {task.isToneCreator ? ` · Ringtone` : ''}
          </p>

          {/* Progress Bar */}
          <div className="mt-2 space-y-1">
            <div className="w-full bg-neutral-200 dark:bg-neutral-800 h-1.5 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-300 rounded-full ${
                  status === 'completed'
                    ? 'bg-emerald-500'
                    : status === 'paused'
                      ? 'bg-neutral-400 dark:bg-neutral-600'
                      : status === 'failed'
                        ? 'bg-red-500'
                        : status === 'merging' || status === 'processing'
                          ? 'bg-sky-500'
                          : 'bg-lime-500'
                }`}
                style={{ width: `${isScheduled ? 0 : Math.min(100, Math.max(0, progress))}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-[10.5px] font-mono text-neutral-600 dark:text-neutral-400 gap-2 tabular-nums">
              {status === 'completed' ? (
                <div className="flex items-center gap-1.5 min-w-0 truncate">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span className="text-emerald-700 dark:text-emerald-400 font-semibold shrink-0">
                    {formatBytes(totalBytes)}
                  </span>
                  <span className="text-neutral-400">·</span>
                  <span className="text-neutral-500 dark:text-neutral-400 font-sans truncate">
                    {readyForBrowserDownload
                      ? 'Archivo listo para descargar en tu navegador'
                      : outputPath || destFolder || 'Guardado en equipo'}
                  </span>
                </div>
              ) : status === 'failed' ? (
                <span className="text-red-600 dark:text-red-400 flex items-center gap-1 font-sans font-medium truncate">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{errorMessage || 'Error en la descarga. Pulsa Reintentar.'}</span>
                </span>
              ) : (
                <span className="truncate font-sans">
                  {phaseMessage ? `${phaseMessage} ` : ''}
                  {status === 'downloading' && (
                    <span className="font-mono">
                      ({formatBytes(downloadedBytes)} / {formatBytes(totalBytes)} · {progress.toFixed(1)}%)
                    </span>
                  )}
                </span>
              )}

              {status === 'downloading' && !isScheduled && (
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-lime-700 dark:text-lime-400 font-semibold">
                    {currentSpeedMbps.toFixed(1)} MB/s
                  </span>
                  {etaSeconds > 0 && (
                    <>
                      <span className="text-neutral-400">|</span>
                      <span>{formatEta(etaSeconds)}</span>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Action buttons */}
      <div className="shrink-0 flex items-center gap-1.5 justify-end pt-2 sm:pt-0 border-t sm:border-t-0 sm:border-l border-neutral-200 dark:border-neutral-800 sm:pl-3">
        {isScheduled && onForceStart && (
          <button
            onClick={() => onForceStart(id)}
            title="Iniciar de inmediato"
            className="px-2.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-neutral-950 text-[10.5px] font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            Iniciar ya
          </button>
        )}

        {isActiveProgress && !isScheduled && (
          <button
            onClick={() => onPause(id)}
            title="Pausar descarga"
            className="p-1.5 rounded-lg bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-300 transition-colors cursor-pointer"
          >
            <Pause className="w-3.5 h-3.5 fill-current" />
          </button>
        )}

        {status === 'paused' && (
          <button
            onClick={() => onResume(id)}
            title="Reanudar descarga"
            className="p-1.5 rounded-lg bg-lime-100 dark:bg-lime-950/60 hover:bg-lime-200 dark:hover:bg-lime-900/60 text-lime-700 dark:text-lime-400 border border-lime-300 dark:border-lime-800/40 transition-colors cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
          </button>
        )}

        {status === 'failed' && onRetry && (
          <button
            onClick={() => onRetry(id)}
            title="Reintentar descarga"
            className="p-1.5 px-2.5 rounded-lg bg-sky-50 dark:bg-sky-950/50 hover:bg-sky-100 dark:hover:bg-sky-900/50 text-sky-700 dark:text-sky-400 border border-sky-200 dark:border-sky-800/40 transition-colors cursor-pointer flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Reintentar</span>
          </button>
        )}

        {status === 'completed' && readyForBrowserDownload && (
          <a
            href={`/api/downloads/${encodeURIComponent(activeJobId)}/file`}
            download
            className="p-1.5 px-2.5 rounded-lg bg-lime-500 hover:bg-lime-400 text-neutral-950 font-bold text-[11px] flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
            title="Guardar archivo en tu dispositivo"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Guardar</span>
          </a>
        )}

        {status === 'completed' && !readyForBrowserDownload && (
          <>
            {outputPath && (
              <button
                onClick={handleOpenFile}
                title="Reproducir o abrir archivo"
                className="p-1.5 px-2.5 rounded-lg bg-lime-500 hover:bg-lime-400 text-neutral-950 font-bold text-[11px] flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Abrir</span>
              </button>
            )}
            <button
              onClick={handleOpenFolder}
              title="Abrir carpeta de destino"
              className="p-1.5 px-2.5 rounded-lg bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-200 font-semibold text-[11px] flex items-center gap-1 border border-neutral-200 dark:border-neutral-700 transition-colors cursor-pointer whitespace-nowrap"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>Carpeta</span>
            </button>
          </>
        )}

        <button
          onClick={handleCopyUrl}
          title="Copiar enlace original"
          className="p-1.5 rounded-lg bg-neutral-100 dark:bg-neutral-800/60 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-500 dark:text-neutral-400 transition-colors cursor-pointer"
        >
          <Copy className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={() => onRemove(id)}
          title="Eliminar de la lista"
          className="p-1.5 rounded-lg bg-neutral-100 dark:bg-neutral-800/60 hover:bg-red-100 dark:hover:bg-red-950/60 hover:text-red-700 dark:hover:text-red-400 text-neutral-500 dark:text-neutral-400 transition-colors cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
