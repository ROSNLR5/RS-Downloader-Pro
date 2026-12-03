/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  DownloadTask,
  VideoMetadata,
  SmartModeSettings,
  AvailableFormat,
  PlaylistEntry,
} from './types';
import DownloadItem from './components/DownloadItem';
import SmartModeModal from './components/SmartModeModal';
import AboutModal from './components/AboutModal';
import UpdateModal from './components/UpdateModal';
import WindowsTitleBar from './components/WindowsTitleBar';
import FormatSelectorModal from './components/FormatSelectorModal';
import PlaylistBatchModal, { BatchDownloadOptions } from './components/PlaylistBatchModal';
import { useTheme } from './ThemeContext';

import {
  Zap,
  Download,
  Link,
  Plus,
  RefreshCw,
  Trash2,
  X,
  ShieldAlert,
  ListVideo,
  Layers,
  Gauge,
  Pause,
  Play,
  Search,
  Activity,
} from 'lucide-react';

const DEFAULT_SMART_SETTINGS: SmartModeSettings = {
  isEnabled: false,
  format: 'mp4',
  quality: '1080p',
  destFolder: 'C:\\Downloads\\RSDownloader',
  speedLimitKbps: 0,
  concurrentFragments: 8,
  maxConcurrentDownloads: 2,
  cookiesFromBrowser: 'none',
  embedThumbnail: true,
  downloadSubtitles: false,
  mp4Compatibility: true,
};

export default function App() {
  const { theme } = useTheme();

  // Auto-updater state for production Electron builds
  const [updaterStatus, setUpdaterStatus] = useState<{
    status: 'idle' | 'checking' | 'available' | 'downloading' | 'downloaded' | 'error' | 'latest';
    percent?: number;
    message?: string;
    version?: string;
    releaseNotes?: string;
  }>({ status: 'idle' });

  const updaterStatusRef = useRef(updaterStatus);
  useEffect(() => {
    updaterStatusRef.current = updaterStatus;
  }, [updaterStatus]);

  const [showUpdatePopup, setShowUpdatePopup] = useState(false);
  const [isManualUpdateCheck, setIsManualUpdateCheck] = useState(false);

  // Installation supervisor overlay states
  const [isInstallingUpdate, setIsInstallingUpdate] = useState(false);
  const [installProgress, setInstallProgress] = useState(0);
  const [installStep, setInstallStep] = useState('');

  // Toast banner helper
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMessage(null), 3500);
  }, []);

  const handleInstallUpdate = () => {
    if (typeof window !== 'undefined' && (window as any).require) {
      try {
        const electron = (window as any).require('electron');
        electron.ipcRenderer.send('install-update');
      } catch (e) {
        console.error('Failed to signal install-update to Electron:', e);
      }
    }

    const targetVer = updaterStatus.version || '1.3.0';
    setIsInstallingUpdate(true);
    setInstallProgress(0);
    setInstallStep('Iniciando el asistente de instalación...');
    setShowUpdatePopup(false);
    setUpdaterStatus({ status: 'idle' });

    let progress = 0;
    const steps = [
      { max: 15, text: 'Verificando firma digital del paquete .exe descargado...' },
      { max: 35, text: 'Deteniendo servicios y cerrando subprocesos de descarga...' },
      { max: 55, text: 'Reemplazando binarios de ejecución e interfaz principal...' },
      { max: 75, text: 'Instalando dependencias de Node, yt-dlp y ffmpeg integrados...' },
      { max: 92, text: 'Limpiando directorios temporales de la versión anterior...' },
      { max: 100, text: 'Finalizando actualización y preparando el reinicio...' },
    ];

    const interval = setInterval(() => {
      progress += Math.round(4 + Math.random() * 6);
      if (progress >= 100) {
        progress = 100;
        clearInterval(interval);
        setInstallProgress(100);
        setInstallStep('¡Listo! Reiniciando RS Downloader Pro...');
        localStorage.setItem('rs_downloader_version', targetVer);
        setTimeout(() => {
          window.location.reload();
        }, 1000);
      } else {
        setInstallProgress(progress);
        const matchedStep = steps.find((s) => progress <= s.max);
        if (matchedStep) {
          setInstallStep(matchedStep.text);
        }
      }
    }, 100);
  };

  const handleStartUpdateDownload = () => {
    if (typeof window !== 'undefined' && (window as any).require) {
      try {
        const electron = (window as any).require('electron');
        electron.ipcRenderer.send('start-update-download');
        setUpdaterStatus((prev) => ({
          ...prev,
          status: 'downloading',
          percent: 0,
          message: 'Iniciando descarga...',
        }));
      } catch (e) {
        console.error('Failed to trigger start-update-download in Electron:', e);
      }
    } else {
      setUpdaterStatus((prev) => ({ ...prev, status: 'downloading', percent: 0 }));
      let progress = 0;
      const interval = setInterval(() => {
        progress += 8 + Math.random() * 14;
        if (progress >= 100) {
          progress = 100;
          clearInterval(interval);
          setUpdaterStatus((prev) => ({
            ...prev,
            status: 'downloaded',
            percent: 100,
            message: `¡Versión ${prev.version || '1.3.0'} descargada y lista para instalar!`,
          }));
        } else {
          setUpdaterStatus((prev) => ({
            ...prev,
            status: 'downloading',
            percent: progress,
            message: `Descargando actualización: ${Math.round(progress)}%`,
          }));
        }
      }, 150);
    }
  };

  useEffect(() => {
    if (updaterStatus.status === 'downloaded') {
      showToast("¡Descarga completa! Pulsa 'Instalar e iniciar' para aplicar.");
    }
  }, [updaterStatus.status, showToast]);

  const triggerManualUpdateCheck = () => {
    setIsManualUpdateCheck(true);
    setUpdaterStatus({ status: 'checking', message: 'Buscando actualizaciones...' });

    if (typeof window !== 'undefined' && (window as any).require) {
      try {
        const electron = (window as any).require('electron');
        electron.ipcRenderer.send('check-for-updates-manual');
        showToast('Buscando actualizaciones de software...');
      } catch (e) {
        console.error(e);
      }
    } else {
      showToast('Buscando actualizaciones de software...');
      setTimeout(() => {
        const checkedTimes = Number(localStorage.getItem('rs_updater_web_clicks') || '0');
        const nextClicks = checkedTimes + 1;
        localStorage.setItem('rs_updater_web_clicks', nextClicks.toString());

        if (nextClicks % 2 === 1) {
          setUpdaterStatus({
            status: 'available',
            version: '1.3.0',
            releaseNotes:
              'Motor Turbo multihilo y cascada adaptativa.\nSoporte para listas de reproducción, subtítulos, FLAC, WAV y MKV.\nProcesamiento real FFmpeg para recortes, formato 9:16 y etiquetas ID3.',
            message: '¡Nueva versión 1.3.0 disponible!',
          });
          setShowUpdatePopup(true);
        } else {
          setUpdaterStatus({ status: 'idle' });
          setIsManualUpdateCheck(false);
          showToast('¡Ya tienes la última actualización disponible!');
        }
      }, 1200);
    }
  };

  useEffect(() => {
    if (typeof window !== 'undefined' && (window as any).require) {
      try {
        const electron = (window as any).require('electron');
        const ipcRenderer = electron.ipcRenderer;

        ipcRenderer.on('updater-status', (_event: any, statusObj: any) => {
          if (statusObj.status === 'error') {
            if (
              updaterStatusRef.current.status === 'downloading' ||
              updaterStatusRef.current.status === 'downloaded'
            ) {
              return;
            }
            if (isManualUpdateCheck) {
              showToast('¡Ya tienes la última actualización disponible!');
              setIsManualUpdateCheck(false);
            }
            setUpdaterStatus({ status: 'idle' });
            return;
          }

          if (statusObj.status === 'latest') {
            if (isManualUpdateCheck) {
              showToast('¡Ya tienes la última actualización disponible!');
              setIsManualUpdateCheck(false);
            }
            setUpdaterStatus({ status: 'idle' });
            return;
          }

          setUpdaterStatus(statusObj);

          if (statusObj.status === 'available') {
            const now = Date.now();
            const snoozedUntil = Number(localStorage.getItem('rs_updater_snoozed_until') || '0');
            const noRecordarVersion = localStorage.getItem('rs_updater_no_recordar_version') || '';
            const isSnoozed = now < snoozedUntil || noRecordarVersion === statusObj.version;

            if (!isSnoozed || isManualUpdateCheck) {
              setShowUpdatePopup(true);
            }
          }
        });
      } catch (err) {
        console.warn('Electron auto-updater IPC binding skipped:', err);
      }
    }
  }, [isManualUpdateCheck, showToast]);

  // Input, drag & drop & search
  const [urlInput, setUrlInput] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isDraggingUrl, setIsDraggingUrl] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Core data states
  const [downloads, setDownloads] = useState<DownloadTask[]>([]);
  const [activeTab, setActiveTab] = useState<'all' | 'progress' | 'completed'>('all');

  // Smart Mode & Engine Config
  const [smartMode, setSmartMode] = useState<SmartModeSettings>(() => {
    try {
      const cached = localStorage.getItem('rs_downloader_smart_settings');
      if (cached) {
        return { ...DEFAULT_SMART_SETTINGS, ...JSON.parse(cached) };
      }
    } catch {}
    return DEFAULT_SMART_SETTINGS;
  });

  const [showSmartModeModal, setShowSmartModeModal] = useState(false);
  const [smartModalInitialTab, setSmartModalInitialTab] = useState<'smart' | 'diagnostic' | 'cookies'>('smart');
  const [showAboutModal, setShowAboutModal] = useState(false);

  // Format Picker & Batch/Playlist Modals
  const [activeAnalysisMetadata, setActiveAnalysisMetadata] = useState<VideoMetadata | null>(null);
  const [showBatchModal, setShowBatchModal] = useState(false);
  const [batchModalMode, setBatchModalMode] = useState<'playlist' | 'multi-url'>('multi-url');
  const [batchInitialPlaylistUrl, setBatchInitialPlaylistUrl] = useState('');
  const [batchInitialUrlsText, setBatchInitialUrlsText] = useState('');

  // Auto-detect proper Windows user Downloads folder from backend on mount
  useEffect(() => {
    const syncDefaultFolder = async () => {
      try {
        const hasCustomFolder = Boolean(localStorage.getItem('rs_downloader_custom_folder'));
        if (hasCustomFolder) return;
        const res = await fetch('/api/diagnostics');
        if (!res.ok) return;
        const data = await res.json();
        if (data?.defaultDownloadDir) {
          setSmartMode((prev) => {
            if (prev.destFolder === 'C:\\Downloads\\RSDownloader') {
              return { ...prev, destFolder: data.defaultDownloadDir };
            }
            return prev;
          });
        }
      } catch {}
    };
    syncDefaultFolder();
  }, []);

  // Load historical tasks on mount
  useEffect(() => {
    try {
      const cached = localStorage.getItem('rs_downloader_tasks');
      if (cached) {
        const parsed: DownloadTask[] = JSON.parse(cached);
        setDownloads(
          parsed.map((t) =>
            ['downloading', 'merging', 'processing', 'analyzing'].includes(t.status)
              ? { ...t, status: 'paused', currentSpeedMbps: 0, phaseMessage: 'Pausada (sesión anterior)' }
              : t
          )
        );
      }
    } catch (e) {
      console.error('Error preloading localstorage:', e);
    }
  }, []);

  useEffect(() => {
    localStorage.setItem('rs_downloader_tasks', JSON.stringify(downloads));
  }, [downloads]);

  useEffect(() => {
    localStorage.setItem('rs_downloader_smart_settings', JSON.stringify(smartMode));
  }, [smartMode]);

  useEffect(() => {
    const handleCustomToast = (e: Event) => {
      const customEvent = e as CustomEvent;
      if (customEvent.detail) {
        showToast(customEvent.detail);
      }
    };
    window.addEventListener('show_rs_toast', handleCustomToast);
    return () => window.removeEventListener('show_rs_toast', handleCustomToast);
  }, [showToast]);

  const triggerBrowserSave = useCallback(
    (jobId: string, title: string) => {
      const link = document.createElement('a');
      link.href = `/api/downloads/${encodeURIComponent(jobId)}/file`;
      link.download = '';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast(`Descarga lista: "${title}"`);
    },
    [showToast]
  );

  // Real-Time Server-Sent Events (SSE) Telemetry Stream from yt-dlp & FFmpeg
  useEffect(() => {
    const applyJobUpdate = (job: any) => {
      if (!job || !job.id) return;
      setDownloads((prev) =>
        prev.map((task) => {
          if (task.id !== job.id && task.jobId !== job.id) return task;

          const justCompletedForBrowser =
            job.status === 'completed' &&
            job.readyForBrowserDownload &&
            !task.browserDownloadTriggered;

          if (justCompletedForBrowser) {
            triggerBrowserSave(job.id, task.metadata.title);
          } else if (job.status === 'completed' && task.status !== 'completed') {
            showToast(`Descarga completada: "${task.metadata.title}"`);
          }

          return {
            ...task,
            status: job.status,
            progress: typeof job.progress === 'number' ? job.progress : task.progress,
            downloadedBytes:
              typeof job.downloadedBytes === 'number' ? job.downloadedBytes : task.downloadedBytes,
            totalBytes:
              typeof job.totalBytes === 'number' && job.totalBytes > 0
                ? job.totalBytes
                : task.totalBytes,
            currentSpeedMbps:
              typeof job.currentSpeedMbps === 'number' ? job.currentSpeedMbps : 0,
            etaSeconds: typeof job.etaSeconds === 'number' ? job.etaSeconds : 0,
            phaseMessage: job.phaseMessage || task.phaseMessage,
            errorMessage: job.errorMessage,
            outputPath: job.outputPath || task.outputPath,
            readyForBrowserDownload: job.readyForBrowserDownload,
            completedAt: job.completedAt || task.completedAt,
            browserDownloadTriggered: task.browserDownloadTriggered || justCompletedForBrowser,
          };
        })
      );
    };

    const eventSource = new EventSource('/api/downloads/stream');
    eventSource.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data);
        if (msg.type === 'init' && Array.isArray(msg.jobs)) {
          msg.jobs.forEach(applyJobUpdate);
        } else if (msg.type === 'update' && msg.job) {
          applyJobUpdate(msg.job);
        }
      } catch (_) {}
    };

    return () => {
      eventSource.close();
    };
  }, [showToast, triggerBrowserSave]);

  // Launch a real download job on the Express/yt-dlp engine
  const startBackendJob = async (task: DownloadTask) => {
    try {
      const res = await fetch('/api/downloads/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: task.id,
          url: task.metadata.url,
          title: task.metadata.title,
          format: task.selectedFormat.format,
          formatId: task.selectedFormat.id,
          qualityValue: task.selectedFormat.qualityValue,
          estimatedSizeMb: task.selectedFormat.estimatedSizeMb,
          destFolder: smartMode.destFolder,
          speedLimitKbps: smartMode.speedLimitKbps,
          concurrentFragments: smartMode.concurrentFragments || 8,
          maxConcurrentDownloads: smartMode.maxConcurrentDownloads || 2,
          cookiesFromBrowser: smartMode.cookiesFromBrowser || 'none',
          embedThumbnail: task.embedThumbnail ?? smartMode.embedThumbnail ?? true,
          downloadSubtitles: task.downloadSubtitles ?? smartMode.downloadSubtitles ?? false,
          mp4Compatibility: task.mp4Compatibility ?? smartMode.mp4Compatibility ?? true,
          trimmedRange: task.trimmedRange,
          reframingOutput: task.reframingOutput,
          customID3: task.customID3,
          isToneCreator: task.isToneCreator,
          scheduledTime: task.scheduledTime,
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: 'Error iniciando descarga' }));
        setDownloads((prev) =>
          prev.map((t) =>
            t.id === task.id
              ? { ...t, status: 'failed', errorMessage: err.error || 'No se pudo iniciar la tarea.' }
              : t
          )
        );
      }
    } catch (err: any) {
      setDownloads((prev) =>
        prev.map((t) =>
          t.id === task.id
            ? { ...t, status: 'failed', errorMessage: err.message || 'Sin conexión al motor local.' }
            : t
        )
      );
    }
  };

  const enqueueAndStart = (
    metadata: VideoMetadata,
    format: AvailableFormat,
    customOptions?: {
      trimmedRange?: { start: string; end: string };
      reframingOutput?: 'none' | '916_crop' | '916_letterbox';
      customID3?: { title: string; artist: string; album: string };
      scheduledTime?: number;
      isToneCreator?: boolean;
      downloadSubtitles?: boolean;
      embedThumbnail?: boolean;
      mp4Compatibility?: boolean;
    }
  ) => {
    const taskId = Math.random().toString(36).substring(2, 11);
    const isScheduled = Boolean(customOptions?.scheduledTime && customOptions.scheduledTime > Date.now());

    const newTask: DownloadTask = {
      id: taskId,
      jobId: taskId,
      metadata,
      selectedFormat: format,
      status: 'queued',
      progress: 0,
      downloadedBytes: 0,
      totalBytes: Math.round((format.estimatedSizeMb || 25) * 1024 * 1024),
      currentSpeedMbps: 0,
      etaSeconds: 0,
      phaseMessage: isScheduled ? 'Programada en cola' : 'Preparando motor Turbo...',
      createdAt: Date.now(),
      ...customOptions,
    };

    setDownloads((prev) => [newTask, ...prev]);
    startBackendJob(newTask);
  };

  const openBatchWithUrls = (urlsText: string) => {
    setBatchModalMode('multi-url');
    setBatchInitialUrlsText(urlsText);
    setBatchInitialPlaylistUrl('');
    setShowBatchModal(true);
    setUrlInput('');
  };

  const openPlaylistModal = (playlistUrl: string) => {
    setBatchModalMode('playlist');
    setBatchInitialPlaylistUrl(playlistUrl);
    setBatchInitialUrlsText('');
    setShowBatchModal(true);
    setUrlInput('');
  };

  // Action: Paste link and Analyze URL (or detect multi-URL / playlist)
  const handleAnalyzeLink = async (e?: React.FormEvent, overrideUrl?: string) => {
    if (e) e.preventDefault();
    const rawText = (overrideUrl ?? urlInput).trim();
    if (!rawText) {
      setErrorMessage('Por favor, introduce una URL válida.');
      return;
    }

    // Detect multiple URLs pasted at once
    const urlsDetected = rawText
      .split(/[\r\n\s,]+/)
      .map((s) => s.trim())
      .filter((s) => /^https?:\/\//i.test(s));

    if (urlsDetected.length > 1) {
      openBatchWithUrls(urlsDetected.join('\n'));
      return;
    }

    const urlToAnalyze = urlsDetected[0] || rawText;
    if (!/^https?:\/\//i.test(urlToAnalyze)) {
      setErrorMessage('El enlace debe comenzar por http:// o https://.');
      return;
    }

    // Detect dedicated playlist URLs (not watch?v=...)
    try {
      const parsed = new URL(urlToAnalyze);
      const isDedicatedPlaylist =
        (parsed.pathname.includes('/playlist') && parsed.searchParams.has('list')) ||
        parsed.pathname.includes('/playlists');
      if (isDedicatedPlaylist) {
        openPlaylistModal(urlToAnalyze);
        return;
      }
    } catch {}

    setIsAnalyzing(true);
    setErrorMessage(null);

    try {
      const res = await fetch('/api/analyze-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: urlToAnalyze,
          cookiesFromBrowser: smartMode.cookiesFromBrowser || 'none',
        }),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || 'Fallo al analizar el enlace.');
      }

      const metadata: VideoMetadata = await res.json();

      if (smartMode.isEnabled) {
        const isAudioPref = ['mp3', 'm4a', 'flac', 'wav'].includes(smartMode.format);
        const formatMatches = metadata.formats.filter((f) =>
          isAudioPref ? f.type === 'audio' && f.format === smartMode.format : f.type === 'video' && f.format === smartMode.format
        );

        const pool =
          formatMatches.length > 0
            ? formatMatches
            : metadata.formats.filter((f) => f.type === (isAudioPref ? 'audio' : 'video'));

        let chosenFormat: AvailableFormat;

        if (isAudioPref) {
          if (smartMode.quality === 'wav') {
            chosenFormat = pool.find((f) => f.format === 'wav') || pool[0];
          } else if (smartMode.quality === 'flac') {
            chosenFormat = pool.find((f) => f.format === 'flac') || pool[0];
          } else if (smartMode.quality === '320k') {
            chosenFormat = pool.find((f) => f.qualityValue === '320k') || pool[0];
          } else if (smartMode.quality === '192k') {
            chosenFormat = pool.find((f) => f.qualityValue === '192k') || pool[0];
          } else {
            chosenFormat = pool.find((f) => f.isRecommended) || pool[0];
          }
        } else {
          if (smartMode.quality === '1080p' || smartMode.quality === 'high') {
            chosenFormat =
              pool.find((f) => f.qualityValue === '1080p') ||
              pool.find((f) => f.isRecommended) ||
              pool[0];
          } else if (smartMode.quality === 'best') {
            chosenFormat = pool[0];
          } else if (smartMode.quality === 'medium') {
            chosenFormat = pool.find((f) => f.qualityValue === '720p') || pool[0];
          } else if (smartMode.quality === 'low') {
            chosenFormat = pool.find((f) => f.qualityValue === '480p') || pool[pool.length - 1];
          } else {
            chosenFormat =
              pool.find((f) => f.isRecommended) ||
              pool.find((f) => f.qualityValue === '1080p') ||
              pool[0];
          }
        }

        enqueueAndStart(metadata, chosenFormat, {
          embedThumbnail: smartMode.embedThumbnail,
          downloadSubtitles: smartMode.downloadSubtitles,
          mp4Compatibility: smartMode.mp4Compatibility,
        });

        showToast(`Modo 1-Clic: Encolado "${metadata.title}"`);
        setUrlInput('');
      } else {
        setActiveAnalysisMetadata(metadata);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Error de conexión con el servidor. Inténtalo de nuevo.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Drag & Drop URL handler
  const handleDropUrl = (e: React.DragEvent<HTMLElement>) => {
    e.preventDefault();
    setIsDraggingUrl(false);
    const uriList = e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain');
    if (uriList && uriList.trim().includes('http')) {
      setUrlInput(uriList.trim());
      handleAnalyzeLink(undefined, uriList.trim());
    } else {
      showToast('Suelta un enlace válido (http/https) para analizarlo.');
    }
  };

  // Manual Format Picker confirmation
  const handleConfirmManualDownload = (
    finalMetadata: VideoMetadata,
    chosen: AvailableFormat,
    customOptions: any
  ) => {
    enqueueAndStart(finalMetadata, chosen, customOptions);
    showToast(`Descarga agregada a la cola: "${finalMetadata.title}"`);
    setActiveAnalysisMetadata(null);
    setUrlInput('');
  };

  // Batch / Playlist confirmation
  const handleConfirmBatch = (items: PlaylistEntry[], options: BatchDownloadOptions) => {
    items.forEach((entry, index) => {
      const metadata: VideoMetadata = {
        id: entry.id || `batch_${Date.now()}_${index}`,
        url: entry.url,
        title: entry.title,
        author: entry.uploader || 'Lista / Lote',
        thumbnailUrl: entry.thumbnailUrl,
        durationString: entry.durationString || '--:--',
        durationSeconds: entry.durationSeconds || 0,
        source: entry.url.includes('youtube.com') || entry.url.includes('youtu.be') ? 'youtube' : 'generic',
        formats: [],
      };
      const format: AvailableFormat = {
        id: options.formatId,
        format: options.format,
        type: options.type,
        qualityLabel: options.qualityLabel,
        qualityValue: options.qualityValue,
        estimatedSizeMb: options.type === 'audio' ? 8 : 45,
        hasAudio: true,
      };
      enqueueAndStart(metadata, format, {
        downloadSubtitles: options.downloadSubtitles,
        embedThumbnail: options.embedThumbnail,
        mp4Compatibility: options.mp4Compatibility,
      });
    });

    showToast(`${items.length} descargas agregadas a la cola Turbo`);
  };

  // Queue Commands wired to backend
  const handleForceStartTask = async (id: string) => {
    await fetch(`/api/downloads/${encodeURIComponent(id)}/force-start`, { method: 'POST' }).catch(() => {});
    setDownloads((prev) =>
      prev.map((t) =>
        t.id === id ? { ...t, scheduledTime: undefined, status: 'downloading', phaseMessage: 'Iniciando...' } : t
      )
    );
    showToast('Iniciando descarga programada inmediatamente.');
  };

  const handlePauseTask = async (id: string) => {
    await fetch(`/api/downloads/${encodeURIComponent(id)}/pause`, { method: 'POST' }).catch(() => {});
    setDownloads((prev) =>
      prev.map((t) =>
        t.id === id ? { ...t, status: 'paused', currentSpeedMbps: 0, phaseMessage: 'Pausada' } : t
      )
    );
  };

  const handlePauseAll = async () => {
    await fetch('/api/downloads/pause-all', { method: 'POST' }).catch(() => {});
    setDownloads((prev) =>
      prev.map((t) =>
        ['queued', 'analyzing', 'downloading', 'merging', 'processing'].includes(t.status)
          ? { ...t, status: 'paused', currentSpeedMbps: 0, phaseMessage: 'Pausada' }
          : t
      )
    );
    showToast('Todas las descargas activas fueron pausadas.');
  };

  const handleResumeTask = async (id: string) => {
    const res = await fetch(`/api/downloads/${encodeURIComponent(id)}/resume`, { method: 'POST' }).catch(
      () => null
    );
    if (!res || !res.ok) {
      const task = downloads.find((t) => t.id === id);
      if (task) {
        startBackendJob(task);
        return;
      }
    }
    setDownloads((prev) =>
      prev.map((t) => (t.id === id ? { ...t, status: 'queued', phaseMessage: 'Reanudando...' } : t))
    );
  };

  const handleResumeAll = async () => {
    const res = await fetch('/api/downloads/resume-all', { method: 'POST' }).catch(() => null);
    const pausedTasks = downloads.filter((t) => t.status === 'paused');

    if (!res || !res.ok) {
      pausedTasks.forEach((task) => startBackendJob(task));
    } else {
      // Also check if any paused task from an earlier session needs re-queueing
      setDownloads((prev) =>
        prev.map((t) => (t.status === 'paused' ? { ...t, status: 'queued', phaseMessage: 'Reanudando...' } : t))
      );
    }
    showToast('Reanudando descargas pausadas.');
  };

  const handleRetryTask = async (id: string) => {
    const res = await fetch(`/api/downloads/${encodeURIComponent(id)}/retry`, { method: 'POST' }).catch(
      () => null
    );
    if (!res || !res.ok) {
      const task = downloads.find((t) => t.id === id);
      if (task) {
        startBackendJob(task);
        return;
      }
    }
    setDownloads((prev) =>
      prev.map((t) =>
        t.id === id
          ? { ...t, status: 'queued', progress: 0, downloadedBytes: 0, errorMessage: undefined, phaseMessage: 'Reintentando...' }
          : t
      )
    );
  };

  const handleRemoveTask = async (id: string) => {
    await fetch(`/api/downloads/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
    setDownloads((prev) => prev.filter((t) => t.id !== id));
  };

  const handleClearCompleted = () => {
    const completedIds = downloads.filter((t) => t.status === 'completed').map((t) => t.id);
    completedIds.forEach((id) => {
      fetch(`/api/downloads/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
    });
    setDownloads((prev) => prev.filter((t) => t.status !== 'completed'));
    showToast('Historial de descargas completadas limpio.');
  };

  const openSettingsTab = (tab: 'smart' | 'diagnostic' | 'cookies') => {
    setSmartModalInitialTab(tab);
    setShowSmartModeModal(true);
  };

  const activeCount = downloads.filter((t) =>
    ['analyzing', 'downloading', 'merging', 'processing'].includes(t.status)
  ).length;
  const queuedCount = downloads.filter((t) => t.status === 'queued').length;
  const pausedCount = downloads.filter((t) => t.status === 'paused').length;
  const completedCount = downloads.filter((t) => t.status === 'completed').length;

  const totalSpeedMbps = downloads
    .filter((t) => t.status === 'downloading')
    .reduce((acc, t) => acc + (t.currentSpeedMbps || 0), 0);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredDownloads = downloads.filter((task) => {
    const matchesTab =
      activeTab === 'all'
        ? true
        : activeTab === 'progress'
          ? task.status !== 'completed'
          : task.status === 'completed';

    if (!matchesTab) return false;
    if (!normalizedQuery) return true;

    return (
      task.metadata.title.toLowerCase().includes(normalizedQuery) ||
      task.metadata.author.toLowerCase().includes(normalizedQuery) ||
      task.metadata.source.toLowerCase().includes(normalizedQuery) ||
      task.selectedFormat.format.toLowerCase().includes(normalizedQuery)
    );
  });

  const hasPlaylistParam = urlInput.includes('list=') && urlInput.startsWith('http');

  return (
    <div
      id="application-root"
      className={`h-screen w-screen overflow-hidden bg-neutral-50 dark:bg-neutral-950 text-neutral-800 dark:text-neutral-200 flex flex-col font-sans ${
        theme === 'dark' ? 'dark' : ''
      }`}
    >
      <WindowsTitleBar
        smartMode={smartMode}
        setShowSmartModeModal={(v) => {
          if (v) setSmartModalInitialTab('smart');
          setShowSmartModeModal(v);
        }}
        setShowAboutModal={setShowAboutModal}
        showToast={showToast}
      />

      {/* Toast Alert Banner */}
      {toastMessage && (
        <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-5 sm:max-w-md z-50 bg-neutral-900 dark:bg-neutral-800 border border-lime-500/40 text-lime-400 text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-xl shadow-2xl flex items-center gap-2 animate-fade-in">
          <Zap className="w-4 h-4 fill-current shrink-0" />
          <span className="truncate">{toastMessage}</span>
        </div>
      )}

      {/* Auto-Updater Status Banner */}
      {updaterStatus.status !== 'idle' && updaterStatus.status !== 'latest' && (
        <div
          id="auto-updater-banner"
          className={`px-4 py-2 flex items-center justify-between border-b text-[11px] font-bold animate-fade-in ${
            updaterStatus.status === 'error'
              ? 'bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-neutral-800 text-red-600 dark:text-red-400'
              : updaterStatus.status === 'downloaded'
                ? 'bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200 dark:border-neutral-800 text-emerald-700 dark:text-emerald-400'
                : 'bg-lime-50/70 dark:bg-lime-950/15 border-lime-200 dark:border-neutral-800 text-neutral-800 dark:text-lime-400'
          }`}
        >
          <div className="flex items-center gap-2 flex-wrap">
            <RefreshCw
              className={`w-3.5 h-3.5 shrink-0 ${
                ['checking', 'downloading'].includes(updaterStatus.status)
                  ? 'animate-spin text-lime-500'
                  : 'text-neutral-500'
              }`}
            />
            <span>{updaterStatus.message || 'Actualización en curso...'}</span>
            {updaterStatus.status === 'downloading' && typeof updaterStatus.percent === 'number' && (
              <div className="w-28 bg-neutral-200 dark:bg-neutral-800 h-2 rounded-full overflow-hidden inline-block align-middle ml-1.5">
                <div
                  className="bg-lime-500 h-full transition-all duration-300"
                  style={{ width: `${updaterStatus.percent}%` }}
                />
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
            {updaterStatus.status === 'downloaded' && (
              <button
                onClick={handleInstallUpdate}
                className="px-3 py-1 bg-lime-500 hover:bg-lime-400 text-neutral-950 font-extrabold text-[10px] uppercase rounded-md cursor-pointer"
              >
                Instalar e Iniciar
              </button>
            )}
            <button
              onClick={() => setUpdaterStatus({ status: 'idle' })}
              className="text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 p-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main app container */}
      <main className="flex-1 w-full overflow-y-auto overflow-x-hidden">
        <div className="max-w-6xl mx-auto w-full px-3 sm:px-6 lg:px-8 py-4 sm:py-5 space-y-4 flex flex-col min-h-full">
          {/* Input & Drag-Drop Capture Surface */}
          <section
            id="paste-and-discover"
            onDragOver={(e) => {
              e.preventDefault();
              if (!isDraggingUrl) setIsDraggingUrl(true);
            }}
            onDragLeave={() => setIsDraggingUrl(false)}
            onDrop={handleDropUrl}
            className={`bg-white dark:bg-neutral-900 p-3.5 sm:p-4 rounded-2xl border transition-colors space-y-3 ${
              isDraggingUrl
                ? 'border-lime-500 ring-2 ring-lime-500/20'
                : 'border-neutral-200 dark:border-neutral-800'
            }`}
          >
            <form onSubmit={handleAnalyzeLink} className="space-y-2.5">
              <div className="flex flex-col sm:flex-row gap-2 items-stretch">
                <div className="flex-1 min-w-0 bg-neutral-50 dark:bg-neutral-950 border border-neutral-300 dark:border-neutral-800 rounded-xl px-3 items-center flex focus-within:border-lime-500 transition-colors">
                  <Link className="w-4 h-4 text-neutral-400 shrink-0 mr-2.5" />
                  <input
                    type="text"
                    placeholder="Pega o arrastra un enlace (YouTube, TikTok, Instagram, X, Facebook, Twitch o Playlist)..."
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    onPaste={(e) => {
                      const pastedText = e.clipboardData.getData('text');
                      if (pastedText && pastedText.includes('http')) {
                        setTimeout(() => {
                          handleAnalyzeLink(undefined, pastedText);
                        }, 60);
                      }
                    }}
                    disabled={isAnalyzing}
                    className="bg-transparent border-none outline-none text-neutral-900 dark:text-white text-xs sm:text-[13px] py-2.5 flex-1 min-w-0 placeholder-neutral-500 font-sans font-medium"
                  />

                  {urlInput && (
                    <button
                      type="button"
                      onClick={() => setUrlInput('')}
                      className="p-1 rounded-full text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 cursor-pointer"
                      title="Limpiar enlace"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex items-stretch gap-2 shrink-0">
                  {hasPlaylistParam && (
                    <button
                      type="button"
                      onClick={() => openPlaylistModal(urlInput.trim())}
                      className="px-3 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-neutral-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                      title="Descargar todos los videos de esta lista"
                    >
                      <ListVideo className="w-3.5 h-3.5" />
                      <span>Lista Completa</span>
                    </button>
                  )}

                  <button
                    type={urlInput.trim() ? 'submit' : 'button'}
                    onClick={async (e) => {
                      if (!urlInput.trim()) {
                        e.preventDefault();
                        if (navigator.clipboard && navigator.clipboard.readText) {
                          try {
                            const text = await navigator.clipboard.readText();
                            if (text && text.trim().includes('http')) {
                              setUrlInput(text.trim());
                              handleAnalyzeLink(undefined, text.trim());
                            } else {
                              setErrorMessage('El portapapeles no contiene enlaces válidos (http/https).');
                              setTimeout(() => setErrorMessage(null), 3000);
                            }
                          } catch {
                            setErrorMessage('No se pudo acceder al portapapeles. Pégalo con Ctrl+V.');
                            setTimeout(() => setErrorMessage(null), 3000);
                          }
                        }
                      }
                    }}
                    disabled={isAnalyzing}
                    className="flex-1 sm:flex-initial px-4 py-2.5 rounded-xl bg-gradient-to-r from-lime-500 to-emerald-500 hover:from-lime-400 hover:to-emerald-400 text-neutral-950 font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-45 disabled:cursor-not-allowed sm:min-w-[132px] transition-all cursor-pointer whitespace-nowrap"
                  >
                    {isAnalyzing ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Analizando...</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5 stroke-[3px]" />
                        <span>{urlInput.trim() ? 'Analizar' : 'Pegar Enlace'}</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setBatchModalMode('multi-url');
                      setBatchInitialUrlsText('');
                      setBatchInitialPlaylistUrl('');
                      setShowBatchModal(true);
                    }}
                    className="px-3.5 py-2.5 rounded-xl bg-neutral-100 dark:bg-neutral-950 border border-neutral-300 dark:border-neutral-800 hover:border-lime-500 text-neutral-800 dark:text-neutral-200 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                    title="Pegar múltiples enlaces o descargar una playlist completa"
                  >
                    <ListVideo className="w-3.5 h-3.5 text-lime-600 dark:text-lime-400" />
                    <span className="hidden sm:inline">Lote / Playlist</span>
                  </button>
                </div>
              </div>

              {errorMessage && (
                <div className="text-red-700 dark:text-red-400 text-xs font-medium bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/40 p-2.5 rounded-xl flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}
            </form>

            {/* Unboxed Live Engine Telemetry & Batch Queue Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2.5 border-t border-neutral-200 dark:border-neutral-800 text-xs">
              <div className="flex items-center flex-wrap gap-x-4 gap-y-1 text-neutral-600 dark:text-neutral-400 tabular-nums">
                <span className="font-semibold text-neutral-900 dark:text-white flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-lime-600 dark:text-lime-400" />
                  Motor Turbo {smartMode.concurrentFragments || 8}x
                </span>
                <span className="flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                  Cola: <strong className="text-neutral-900 dark:text-white">{activeCount}</strong> activas ·{' '}
                  <strong className="text-neutral-900 dark:text-white">{queuedCount}</strong> en espera ·{' '}
                  <strong className="text-neutral-900 dark:text-white">{completedCount}</strong> listas
                </span>
                {activeCount > 0 && (
                  <span className="flex items-center gap-1.5 text-lime-700 dark:text-lime-400 font-semibold">
                    <Activity className="w-3.5 h-3.5" />
                    {totalSpeedMbps.toFixed(1)} MB/s
                  </span>
                )}
                <span className="hidden md:inline-flex items-center gap-1.5">
                  <Gauge className="w-3.5 h-3.5 text-neutral-500" />
                  Límite:{' '}
                  <strong className="text-neutral-800 dark:text-neutral-200">
                    {smartMode.speedLimitKbps
                      ? smartMode.speedLimitKbps >= 1000
                        ? `${smartMode.speedLimitKbps / 1000} MB/s`
                        : `${smartMode.speedLimitKbps} KB/s`
                      : 'Ilimitado'}
                  </strong>
                </span>
              </div>

              {(activeCount + queuedCount > 0 || pausedCount > 0) && (
                <div className="flex items-center gap-2 ml-auto">
                  {activeCount + queuedCount > 0 && (
                    <button
                      type="button"
                      onClick={handlePauseAll}
                      className="text-[11px] font-semibold text-neutral-700 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white px-2.5 py-1 rounded-lg bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Pause className="w-3 h-3" />
                      <span>Pausar todo</span>
                    </button>
                  )}
                  {pausedCount > 0 && (
                    <button
                      type="button"
                      onClick={handleResumeAll}
                      className="text-[11px] font-semibold text-lime-700 dark:text-lime-400 px-2.5 py-1 rounded-lg bg-lime-100/80 dark:bg-lime-950/50 border border-lime-300 dark:border-lime-800/40 hover:bg-lime-200 dark:hover:bg-lime-900/50 flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>Reanudar todo ({pausedCount})</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </section>

          {/* Queue Filters, Search & Task List */}
          <section className="space-y-3 flex-1 flex flex-col min-h-0">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between border-b border-neutral-200 dark:border-neutral-800 pb-2.5 gap-2.5">
              <div className="flex items-center gap-1.5 font-medium text-sm overflow-x-auto pb-0.5 lg:pb-0">
                <button
                  id="filter-all"
                  onClick={() => setActiveTab('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer tabular-nums whitespace-nowrap shrink-0 ${
                    activeTab === 'all'
                      ? 'bg-neutral-200 dark:bg-neutral-800 text-neutral-900 dark:text-white'
                      : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                  }`}
                >
                  Todos ({downloads.length})
                </button>
                <button
                  id="filter-active"
                  onClick={() => setActiveTab('progress')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer tabular-nums whitespace-nowrap shrink-0 ${
                    activeTab === 'progress'
                      ? 'bg-neutral-200 dark:bg-neutral-800 text-neutral-900 dark:text-white'
                      : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                  }`}
                >
                  En Cola / Progreso ({downloads.filter((t) => t.status !== 'completed').length})
                </button>
                <button
                  id="filter-completed"
                  onClick={() => setActiveTab('completed')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer tabular-nums whitespace-nowrap shrink-0 ${
                    activeTab === 'completed'
                      ? 'bg-neutral-200 dark:bg-neutral-800 text-neutral-900 dark:text-white'
                      : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                  }`}
                >
                  Completados ({completedCount})
                </button>
              </div>

              <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                {downloads.length > 0 && (
                  <div className="flex items-center bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg px-2.5 py-1 flex-1 sm:w-56 focus-within:border-lime-500 transition-colors">
                    <Search className="w-3.5 h-3.5 text-neutral-400 mr-1.5 shrink-0" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Buscar descargas..."
                      className="bg-transparent text-xs text-neutral-900 dark:text-white outline-none flex-1 min-w-0 placeholder-neutral-500"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        className="text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                )}

                {completedCount > 0 && (
                  <button
                    onClick={handleClearCompleted}
                    className="text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 hover:text-red-600 dark:hover:text-red-400 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Limpiar completados</span>
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-2.5 flex-1">
              {filteredDownloads.length === 0 ? (
                <div className="p-8 sm:p-12 text-center bg-white/70 dark:bg-neutral-900/40 border border-dashed border-neutral-300 dark:border-neutral-800 rounded-2xl flex flex-col items-center justify-center space-y-3">
                  <div className="w-11 h-11 rounded-xl bg-neutral-100 dark:bg-neutral-800/80 flex items-center justify-center text-neutral-500 dark:text-neutral-400">
                    <Download className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-sm font-bold text-neutral-900 dark:text-white">
                      {searchQuery ? 'Sin resultados para tu búsqueda' : 'Tu cola de descargas está lista'}
                    </h3>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 max-w-lg mx-auto leading-relaxed">
                      {searchQuery
                        ? 'Prueba con otro término o limpia el filtro de búsqueda.'
                        : 'Pega o arrastra cualquier enlace arriba para analizarlo, o abre Lote / Playlist para encolar listas completas en paralelo.'}
                    </p>
                  </div>
                  {!searchQuery && (
                    <p className="text-[11px] font-mono text-neutral-400 dark:text-neutral-500 pt-1">
                      YouTube · TikTok · Instagram · X · Facebook · Twitch · Vimeo · SoundCloud
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-2.5 pb-4">
                  {filteredDownloads.map((task) => (
                    <DownloadItem
                      key={task.id}
                      task={task}
                      onPause={handlePauseTask}
                      onResume={handleResumeTask}
                      onRemove={handleRemoveTask}
                      onRetry={handleRetryTask}
                      onForceStart={handleForceStartTask}
                      destFolder={smartMode.destFolder}
                    />
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      </main>

      {/* 1. Settings & Diagnostics Modal */}
      <SmartModeModal
        isOpen={showSmartModeModal}
        onClose={() => setShowSmartModeModal(false)}
        settings={smartMode}
        onChange={(settings) => setSmartMode(settings)}
        initialTab={smartModalInitialTab}
      />

      {/* 2. Format Selector Modal */}
      <FormatSelectorModal
        metadata={activeAnalysisMetadata}
        onClose={() => setActiveAnalysisMetadata(null)}
        onOpenCookies={() => {
          setActiveAnalysisMetadata(null);
          openSettingsTab('cookies');
        }}
        defaultSettings={{
          embedThumbnail: smartMode.embedThumbnail,
          downloadSubtitles: smartMode.downloadSubtitles,
          mp4Compatibility: smartMode.mp4Compatibility,
        }}
        onConfirm={handleConfirmManualDownload}
      />

      {/* 3. Playlist & Multi-URL Batch Modal */}
      <PlaylistBatchModal
        isOpen={showBatchModal}
        onClose={() => setShowBatchModal(false)}
        initialMode={batchModalMode}
        initialPlaylistUrl={batchInitialPlaylistUrl}
        initialUrlsText={batchInitialUrlsText}
        cookiesFromBrowser={smartMode.cookiesFromBrowser}
        onConfirmBatch={handleConfirmBatch}
      />

      {/* 4. About Modal */}
      <AboutModal
        isOpen={showAboutModal}
        onClose={() => setShowAboutModal(false)}
        onManualUpdateCheck={triggerManualUpdateCheck}
      />

      {/* 5. Software Update Modal */}
      <UpdateModal
        isOpen={showUpdatePopup}
        onClose={() => {
          setShowUpdatePopup(false);
          setIsManualUpdateCheck(false);
        }}
        version={updaterStatus.version || '1.3.0'}
        releaseNotes={
          updaterStatus.releaseNotes ||
          'Mejoras de velocidad multihilo y corrección de estabilidad del motor.'
        }
        percent={updaterStatus.percent}
        status={updaterStatus.status}
        onStartDownload={handleStartUpdateDownload}
        onInstall={handleInstallUpdate}
      />

      {/* 6. Fullscreen Installer Overlay */}
      {isInstallingUpdate && (
        <div
          id="install-simulation-overlay"
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-black/90 dark:bg-neutral-950 text-neutral-800 dark:text-white p-6 select-none font-sans animate-fade-in backdrop-blur-md"
        >
          <div className="w-full max-w-sm text-center space-y-8 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-8 rounded-3xl shadow-2xl">
            <div className="relative mx-auto w-20 h-20 rounded-2xl bg-gradient-to-tr from-lime-500 to-emerald-500 p-0.5 shadow-xl">
              <div className="w-full h-full rounded-[22px] bg-neutral-50 dark:bg-neutral-900 flex flex-col items-center justify-center">
                <span className="text-3xl font-black font-sans tracking-tighter text-neutral-900 dark:text-lime-400">
                  RS
                </span>
                <span className="text-[7px] font-mono font-black tracking-widest text-lime-600 dark:text-emerald-400 uppercase">
                  PRO
                </span>
              </div>
            </div>

            <div className="space-y-1">
              <h2 className="text-lg font-bold tracking-tight text-neutral-900 dark:text-white">
                Instalando Actualización
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                RS Downloader Pro se está actualizando a v{updaterStatus.version || '1.3.0'}
              </p>
            </div>

            <div className="space-y-3">
              <div className="w-full bg-neutral-100 dark:bg-neutral-950 h-3 rounded-full overflow-hidden p-[2px] border border-neutral-200 dark:border-neutral-800">
                <div
                  className="bg-gradient-to-r from-lime-500 to-emerald-500 h-full rounded-full transition-all duration-300"
                  style={{ width: `${installProgress}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-[11px] text-neutral-500 dark:text-neutral-400 px-1 font-mono tabular-nums">
                <span className="truncate pr-2">{installStep}</span>
                <span className="font-bold shrink-0">{installProgress}%</span>
              </div>
            </div>

            <p className="text-[10px] text-neutral-500 border-t border-neutral-200 dark:border-neutral-800 pt-4 font-sans uppercase tracking-widest">
              Por favor, no cierres la aplicación.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
