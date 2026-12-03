/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { BrowserCookieSource, SmartModeSettings, SystemDiagnostics } from '../types';
import {
  Zap,
  X,
  ShieldAlert,
  Folder,
  Settings,
  Check,
  Gauge,
  Activity,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Terminal,
  Volume2,
  Upload,
  Trash2,
  FileText,
  Cpu,
  Globe,
  Layers,
} from 'lucide-react';

interface SmartModeModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: SmartModeSettings;
  onChange: (settings: SmartModeSettings) => void;
  initialTab?: 'smart' | 'diagnostic' | 'cookies';
}

export default function SmartModeModal({
  isOpen,
  onClose,
  settings,
  onChange,
  initialTab = 'smart',
}: SmartModeModalProps) {
  const [activeTab, setActiveTab] = useState<'smart' | 'diagnostic' | 'cookies'>(initialTab);

  // Diagnostics state
  const [diagnostics, setDiagnostics] = useState<SystemDiagnostics | null>(null);
  const [isLoadingDiag, setIsLoadingDiag] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [isTesting, setIsTesting] = useState(false);

  // Cookies Anti-bot state
  const [cookieInfo, setCookieInfo] = useState<{ hasCookies: boolean; size: number; message: string } | null>(null);
  const [cookieText, setCookieText] = useState('');
  const [cookieStatusMsg, setCookieStatusMsg] = useState<string | null>(null);
  const [isSavingCookie, setIsSavingCookie] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      loadDiagnostics();
      loadCookiesInfo();
    }
  }, [isOpen, initialTab]);

  const loadCookiesInfo = async () => {
    try {
      const res = await fetch('/api/cookies');
      if (res.ok) {
        const data = await res.json();
        setCookieInfo(data);
      }
    } catch (_) {}
  };

  const handleSaveCookies = async (contentToSave: string) => {
    if (!contentToSave.trim()) return;
    setIsSavingCookie(true);
    setCookieStatusMsg(null);
    try {
      const res = await fetch('/api/cookies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: contentToSave.trim() }),
      });
      const data = await res.json();
      if (res.ok) {
        setCookieStatusMsg('Archivo cookies.txt guardado correctamente.');
        setCookieText('');
        await loadCookiesInfo();
      } else {
        setCookieStatusMsg('Error: ' + (data.error || 'No se pudieron guardar'));
      }
    } catch (e: any) {
      setCookieStatusMsg('Error de conexión: ' + e.message);
    } finally {
      setIsSavingCookie(false);
    }
  };

  const handleDeleteCookies = async () => {
    try {
      const res = await fetch('/api/cookies', { method: 'DELETE' });
      if (res.ok) {
        setCookieStatusMsg('Cookies eliminadas correctamente.');
        await loadCookiesInfo();
      }
    } catch (_) {}
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        handleSaveCookies(content);
      }
    };
    reader.readAsText(file);
  };

  const loadDiagnostics = async () => {
    setIsLoadingDiag(true);
    try {
      const res = await fetch('/api/diagnostics');
      if (res.ok) {
        const data = await res.json();
        setDiagnostics(data);
      }
    } catch (e) {
      console.error('Error fetching diagnostics:', e);
    } finally {
      setIsLoadingDiag(false);
    }
  };

  const runDiagnosticTest = async () => {
    setIsTesting(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/diagnostics/test', { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        setTestResult(data.summary || 'Diagnóstico completado con éxito.');
        await loadDiagnostics();
      } else {
        setTestResult('Error al comunicar con el motor de diagnóstico.');
      }
    } catch (e: any) {
      setTestResult('Fallo en la prueba de diagnóstico: ' + e.message);
    } finally {
      setIsTesting(false);
    }
  };

  if (!isOpen) return null;

  const toggleSmartMode = () => {
    onChange({
      ...settings,
      isEnabled: !settings.isEnabled,
    });
  };

  const handleFormatChange = (format: SmartModeSettings['format']) => {
    onChange({
      ...settings,
      format,
    });
  };

  const handleQualityChange = (quality: SmartModeSettings['quality']) => {
    onChange({
      ...settings,
      quality,
    });
  };

  const speedOptions = [
    { value: 0, label: 'Ilimitado' },
    { value: 200, label: '200 KB/s' },
    { value: 1000, label: '1 MB/s' },
    { value: 3000, label: '3 MB/s' },
    { value: 8000, label: '8 MB/s' },
    { value: 15000, label: '15 MB/s' },
  ];

  const getSpeedLabel = (kbps: number) => {
    if (kbps === 0) return 'Ilimitado';
    if (kbps < 1000) return `${kbps} KB/s`;
    return `${(kbps / 1000).toFixed(0)} MB/s`;
  };

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const idx = parseInt(e.target.value, 10);
    if (idx >= 0 && idx < speedOptions.length) {
      onChange({
        ...settings,
        speedLimitKbps: speedOptions[idx].value,
      });
    }
  };

  const getSliderIndex = () => {
    const idx = speedOptions.findIndex((opt) => opt.value === (settings.speedLimitKbps || 0));
    return idx === -1 ? 0 : idx;
  };

  const browserCookieOptions: Array<{ id: BrowserCookieSource; label: string }> = [
    { id: 'none', label: 'Desactivado (Solo cookies.txt si existe)' },
    { id: 'chrome', label: 'Google Chrome' },
    { id: 'edge', label: 'Microsoft Edge' },
    { id: 'firefox', label: 'Mozilla Firefox' },
    { id: 'brave', label: 'Brave Browser' },
    { id: 'opera', label: 'Opera' },
  ];

  return (
    <div
      id="smart-mode-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/25 dark:bg-black/65 backdrop-blur-sm p-4 animate-fade-in font-sans"
    >
      <div
        id="smart-mode-modal"
        className="w-full max-w-xl bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
      >
        {/* Header */}
        <div className="p-4 border-b border-neutral-300 dark:border-neutral-800 flex items-center justify-between bg-neutral-50 dark:bg-neutral-900/60">
          <div className="flex items-center gap-2.5">
            <div
              className={`p-1.5 rounded-lg ${
                settings.isEnabled
                  ? 'bg-lime-100 dark:bg-lime-950 text-lime-700 dark:text-lime-400 border border-lime-300 dark:border-lime-800/30'
                  : 'bg-neutral-200 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400'
              }`}
            >
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-neutral-900 dark:text-white text-base">
                Ajustes del Motor & Preferencias
              </h3>
              <p className="text-xs text-neutral-600 dark:text-neutral-400">
                Modo inteligente, aceleración multihilo, red y diagnóstico
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 px-1.5 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-neutral-200 dark:border-neutral-800 px-4 bg-white dark:bg-neutral-950/40 gap-1 sm:gap-2 shrink-0 overflow-x-auto">
          <button
            onClick={() => setActiveTab('smart')}
            className={`py-2.5 px-3 text-xs font-bold border-b-2 flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'smart'
                ? 'border-lime-500 text-lime-700 dark:text-lime-400 bg-lime-50/50 dark:bg-lime-950/20'
                : 'border-transparent text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>Motor & 1-Clic</span>
          </button>
          <button
            onClick={() => setActiveTab('diagnostic')}
            className={`py-2.5 px-3 text-xs font-bold border-b-2 flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'diagnostic'
                ? 'border-lime-500 text-lime-700 dark:text-lime-400 bg-lime-50/50 dark:bg-lime-950/20'
                : 'border-transparent text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Diagnóstico</span>
          </button>
          <button
            onClick={() => {
              setActiveTab('cookies');
              loadCookiesInfo();
            }}
            className={`py-2.5 px-3 text-xs font-bold border-b-2 flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'cookies'
                ? 'border-lime-500 text-lime-700 dark:text-lime-400 bg-lime-50/50 dark:bg-lime-950/20'
                : 'border-transparent text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5 text-amber-500" />
            <span>Anti-Bot / Cookies</span>
          </button>
        </div>

        {/* Modal body */}
        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {activeTab === 'smart' && (
            <div className="space-y-4 animate-fade-in">
              {/* Main Switch Selector */}
              <div className="p-3.5 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-800 flex items-center justify-between">
                <div>
                  <span className="text-sm font-semibold text-neutral-900 dark:text-white block">
                    Activar Modo Inteligente (1-Clic)
                  </span>
                  <span className="text-xs text-neutral-600 dark:text-neutral-400">
                    Descarga enlaces pegados al instante sin abrir el selector manual
                  </span>
                </div>
                <button
                  onClick={toggleSmartMode}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                    settings.isEnabled ? 'bg-lime-500' : 'bg-neutral-300 dark:bg-neutral-800'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white dark:bg-neutral-900 shadow ring-0 transition duration-200 ease-in-out ${
                      settings.isEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Smart Mode Auto-Format & Quality */}
              <div
                className={`space-y-3 transition-opacity duration-200 ${
                  settings.isEnabled ? 'opacity-100' : 'opacity-45 pointer-events-none'
                }`}
              >
                <div>
                  <label className="text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider block mb-1.5">
                    Formato automático (Modo Inteligente)
                  </label>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                    {(['mp4', 'mkv', 'mp3', 'm4a', 'flac', 'wav'] as const).map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => handleFormatChange(fmt)}
                        className={`p-2 rounded-lg border text-xs font-semibold uppercase transition-all cursor-pointer ${
                          settings.format === fmt
                            ? 'bg-lime-100 dark:bg-lime-950/50 border-lime-500 text-lime-700 dark:text-lime-400'
                            : 'bg-white dark:bg-neutral-900 border-neutral-300 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                        }`}
                      >
                        {fmt}
                        <div className="text-[8.5px] lowercase opacity-65">
                          {['mp3', 'm4a', 'flac', 'wav'].includes(fmt) ? 'Audio' : 'Video'}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider block mb-1.5">
                    Calidad preferida
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {[
                      { id: '1080p', label: '1080p Full HD', target: 'Recomendada' },
                      { id: 'best', label: 'Máxima (4K / 2K)', target: 'Video Ultra HD' },
                      { id: 'medium', label: '720p HD', target: 'Video Ligero' },
                      { id: '320k', label: 'MP3 320 kbps', target: 'Audio HQ' },
                      { id: 'flac', label: 'FLAC Lossless', target: 'Sin pérdida' },
                      { id: 'wav', label: 'WAV PCM', target: 'Estudio' },
                    ].map((q) => (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => handleQualityChange(q.id as any)}
                        className={`p-2 rounded-lg border text-left text-xs transition-all flex flex-col justify-between h-12 cursor-pointer ${
                          settings.quality === q.id || (q.id === '1080p' && settings.quality === 'high')
                            ? 'bg-lime-100 dark:bg-lime-950/50 border-lime-500 text-lime-700 dark:text-lime-400'
                            : 'bg-white dark:bg-neutral-900 border-neutral-300 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                        }`}
                      >
                        <span className="font-semibold text-[11px] truncate">{q.label}</span>
                        <span className="text-[9px] text-neutral-500 dark:text-neutral-400">{q.target}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Global Turbo Engine & Queue Settings (Always Active) */}
              <div className="pt-2 border-t border-neutral-200 dark:border-neutral-800 space-y-3">
                <span className="text-[11px] font-bold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider block">
                  Motor Turbo, Cola y Salida (Siempre Activo)
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Turbo Multi-Thread Fragments */}
                  <div className="p-3 rounded-xl border border-neutral-300 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-950/50 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-neutral-900 dark:text-white flex items-center gap-1.5">
                        <Zap className="w-3.5 h-3.5 text-lime-600 dark:text-lime-400" />
                        Hilos por descarga
                      </span>
                      <span className="text-[11px] font-mono font-bold text-lime-700 dark:text-lime-400 tabular-nums">
                        {settings.concurrentFragments || 8}x
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                      {[1, 4, 8, 16].map((threads) => (
                        <button
                          key={threads}
                          type="button"
                          onClick={() => onChange({ ...settings, concurrentFragments: threads })}
                          className={`py-1 rounded-md text-[11px] font-mono font-bold border transition-all cursor-pointer tabular-nums ${
                            (settings.concurrentFragments || 8) === threads
                              ? 'bg-lime-500 text-neutral-950 border-lime-500'
                              : 'bg-white dark:bg-neutral-900 border-neutral-300 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300'
                          }`}
                        >
                          {threads}x
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Queue Max Concurrent Downloads */}
                  <div className="p-3 rounded-xl border border-neutral-300 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-950/50 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-neutral-900 dark:text-white flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                        Cola simultánea
                      </span>
                      <span className="text-[11px] font-mono font-bold text-sky-700 dark:text-sky-400 tabular-nums">
                        {settings.maxConcurrentDownloads || 2} máx
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                      {[1, 2, 3, 4].map((maxC) => (
                        <button
                          key={maxC}
                          type="button"
                          onClick={() => onChange({ ...settings, maxConcurrentDownloads: maxC })}
                          className={`py-1 rounded-md text-[11px] font-mono font-bold border transition-all cursor-pointer tabular-nums ${
                            (settings.maxConcurrentDownloads || 2) === maxC
                              ? 'bg-sky-500 text-white border-sky-500'
                              : 'bg-white dark:bg-neutral-900 border-neutral-300 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300'
                          }`}
                        >
                          {maxC}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Compatibility & Media Enrichment Toggles */}
                <div className="p-3 rounded-xl border border-neutral-300 dark:border-neutral-800 bg-white dark:bg-neutral-900 grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                  <label className="flex items-center gap-2 cursor-pointer select-none text-neutral-800 dark:text-neutral-200">
                    <input
                      type="checkbox"
                      checked={settings.mp4Compatibility !== false}
                      onChange={(e) => onChange({ ...settings, mp4Compatibility: e.target.checked })}
                      className="accent-lime-500 rounded cursor-pointer"
                    />
                    <span>MP4 Universal AAC</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer select-none text-neutral-800 dark:text-neutral-200">
                    <input
                      type="checkbox"
                      checked={settings.embedThumbnail !== false}
                      onChange={(e) => onChange({ ...settings, embedThumbnail: e.target.checked })}
                      className="accent-lime-500 rounded cursor-pointer"
                    />
                    <span>Incrustar carátula</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer select-none text-neutral-800 dark:text-neutral-200">
                    <input
                      type="checkbox"
                      checked={Boolean(settings.downloadSubtitles)}
                      onChange={(e) => onChange({ ...settings, downloadSubtitles: e.target.checked })}
                      className="accent-lime-500 rounded cursor-pointer"
                    />
                    <span>Subtítulos ES/EN</span>
                  </label>
                </div>

                {/* Bandwidth Speed Limiter */}
                <div className="bg-white dark:bg-neutral-900 p-3 rounded-xl border border-neutral-300 dark:border-neutral-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Gauge className="w-4 h-4 text-lime-700 dark:text-lime-400" />
                      <span className="text-xs font-semibold text-neutral-900 dark:text-white">
                        Regulador de Velocidad
                      </span>
                    </div>
                    <span className="text-[11px] font-mono font-bold text-lime-700 dark:text-lime-400 bg-lime-100 dark:bg-lime-950/40 px-2 py-0.5 rounded border border-lime-300 dark:border-lime-800/25 tabular-nums">
                      {getSpeedLabel(settings.speedLimitKbps || 0)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max={speedOptions.length - 1}
                    value={getSliderIndex()}
                    onChange={handleSliderChange}
                    className="w-full accent-lime-500 h-1.5 bg-neutral-300 dark:bg-neutral-800 rounded-lg appearance-none cursor-pointer"
                  />
                </div>

                {/* Output Directory */}
                <div>
                  <div className="flex items-center justify-between mb-1.5 gap-2">
                    <label className="text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">
                      Carpeta de destino local (Windows / Escritorio)
                    </label>
                    {diagnostics?.defaultDownloadDir && settings.destFolder !== diagnostics.defaultDownloadDir && (
                      <button
                        type="button"
                        onClick={() => {
                          localStorage.removeItem('rs_downloader_custom_folder');
                          onChange({ ...settings, destFolder: diagnostics.defaultDownloadDir! });
                        }}
                        className="text-[10.5px] font-semibold text-lime-700 dark:text-lime-400 hover:underline cursor-pointer"
                      >
                        Usar carpeta de Descargas
                      </button>
                    )}
                  </div>
                  <div className="flex bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-800 rounded-lg overflow-hidden p-1 items-center">
                    <div className="p-2 text-neutral-500 dark:text-neutral-400">
                      <Folder className="w-4 h-4 text-amber-500" />
                    </div>
                    <input
                      type="text"
                      value={settings.destFolder}
                      onChange={(e) => {
                        localStorage.setItem('rs_downloader_custom_folder', '1');
                        onChange({ ...settings, destFolder: e.target.value });
                      }}
                      placeholder={diagnostics?.defaultDownloadDir || 'C:\\Users\\TuUsuario\\Downloads\\RSDownloader'}
                      className="bg-transparent text-xs text-neutral-900 dark:text-white border-none outline-none flex-1 min-w-0 py-1 px-2 font-mono"
                    />
                    <button
                      type="button"
                      className="px-2.5 py-1 text-[10.5px] bg-neutral-200 dark:bg-neutral-800 hover:bg-neutral-300 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-300 font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer"
                      onClick={async () => {
                        try {
                          const res = await fetch('/api/select-folder');
                          if (res.ok) {
                            const data = await res.json();
                            if (data.success && data.path) {
                              localStorage.setItem('rs_downloader_custom_folder', '1');
                              onChange({ ...settings, destFolder: data.path });
                            }
                          }
                        } catch (_) {}
                      }}
                    >
                      Examinar...
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'diagnostic' && (
            <div className="space-y-4 animate-fade-in">
              <div className="flex items-center justify-between pb-2 border-b border-neutral-200 dark:border-neutral-800">
                <div>
                  <h4 className="text-xs font-bold text-neutral-900 dark:text-white uppercase tracking-wider">
                    Panel de Diagnóstico del Motor
                  </h4>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    Verificación de FFmpeg, yt-dlp y Runtime JS para descargas y fusión HD.
                  </p>
                </div>
                <button
                  onClick={runDiagnosticTest}
                  disabled={isTesting || isLoadingDiag}
                  className="px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase bg-lime-500 hover:bg-lime-400 text-neutral-950 flex items-center gap-1.5 shadow-sm transition-all cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3 h-3 ${isTesting ? 'animate-spin' : ''}`} />
                  <span>{isTesting ? 'Comprobando...' : 'Probar Ahora'}</span>
                </button>
              </div>

              {testResult && (
                <div className="p-3 rounded-xl border border-lime-300 dark:border-lime-800 bg-lime-50 dark:bg-lime-950/20 text-lime-800 dark:text-lime-300 text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-lime-600 dark:text-lime-400" />
                  <span>{testResult}</span>
                </div>
              )}

              <div className="space-y-3">
                {/* 1. FFmpeg Card */}
                <div className="p-3.5 rounded-xl border bg-white dark:bg-neutral-900 border-neutral-300 dark:border-neutral-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-900/40">
                        <Volume2 className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="text-xs font-bold text-neutral-900 dark:text-white block">
                          FFmpeg (Multiplexor & Post-Procesado)
                        </span>
                        <span className="text-[10px] text-neutral-500 dark:text-neutral-400 font-mono">
                          {diagnostics?.ffmpeg.path || 'Buscando binario...'}
                        </span>
                      </div>
                    </div>

                    {diagnostics?.ffmpeg.available ? (
                      <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-2 py-0.5 rounded-md flex items-center gap-1 tabular-nums">
                        <CheckCircle2 className="w-3 h-3" />
                        v{diagnostics.ffmpeg.version || 'OK'}
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 px-2 py-0.5 rounded-md flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" />
                        No Detectado
                      </span>
                    )}
                  </div>
                  <p className="text-[10.5px] text-neutral-600 dark:text-neutral-400 leading-snug">
                    {diagnostics?.ffmpeg.message || 'Detectando presencia de FFmpeg...'}
                  </p>
                </div>

                {/* 2. yt-dlp Card */}
                <div className="p-3.5 rounded-xl border bg-white dark:bg-neutral-900 border-neutral-300 dark:border-neutral-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 rounded-lg bg-lime-50 dark:bg-lime-950/40 text-lime-700 dark:text-lime-400 border border-lime-200 dark:border-lime-900/40">
                        <Terminal className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="text-xs font-bold text-neutral-900 dark:text-white block">
                          Motor yt-dlp (Extractor Multimedia)
                        </span>
                        <span className="text-[10px] text-neutral-500 dark:text-neutral-400 font-mono">
                          {diagnostics?.ytdlp.path || 'Buscando binario...'}
                        </span>
                      </div>
                    </div>

                    {diagnostics?.ytdlp.available ? (
                      <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-2 py-0.5 rounded-md flex items-center gap-1 tabular-nums">
                        <CheckCircle2 className="w-3 h-3" />
                        v{diagnostics.ytdlp.version || 'OK'}
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 px-2 py-0.5 rounded-md flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" />
                        Faltante
                      </span>
                    )}
                  </div>
                  <p className="text-[10.5px] text-neutral-600 dark:text-neutral-400 leading-snug">
                    {diagnostics?.ytdlp.message || 'Detectando presencia de yt-dlp...'}
                  </p>
                </div>

                {/* 3. Node.js JS Runtime Card */}
                <div className="p-3.5 rounded-xl border bg-white dark:bg-neutral-900 border-neutral-300 dark:border-neutral-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 rounded-lg bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-400 border border-sky-200 dark:border-sky-900/40">
                        <Cpu className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="text-xs font-bold text-neutral-900 dark:text-white block">
                          Runtime JS (Node.js para firmas de YouTube)
                        </span>
                        <span className="text-[10px] text-neutral-500 dark:text-neutral-400 font-mono">
                          {diagnostics?.jsRuntime?.path || 'node'}
                        </span>
                      </div>
                    </div>

                    {diagnostics?.jsRuntime?.available ? (
                      <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-2 py-0.5 rounded-md flex items-center gap-1 tabular-nums">
                        <CheckCircle2 className="w-3 h-3" />
                        {diagnostics.jsRuntime.version || 'OK'}
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 px-2 py-0.5 rounded-md flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" />
                        Opcional
                      </span>
                    )}
                  </div>
                  <p className="text-[10.5px] text-neutral-600 dark:text-neutral-400 leading-snug">
                    {diagnostics?.jsRuntime?.message || 'Verificando intérprete JavaScript...'}
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'cookies' && (
            <div className="space-y-4 animate-fade-in">
              {/* Auto Browser Cookie Selector (Desktop PC) */}
              <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-950/60 border border-neutral-300 dark:border-neutral-800 space-y-2.5">
                <div className="flex items-start gap-2.5">
                  <Globe className="w-4 h-4 text-lime-600 dark:text-lime-400 shrink-0 mt-0.5" />
                  <div className="flex-1 min-w-0">
                    <h4 className="text-xs font-bold text-neutral-900 dark:text-white">
                      Cookies Automáticas del Navegador (Windows / PC Local)
                    </h4>
                    <p className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-0.5 leading-snug">
                      Lee directamente tu sesión iniciada en Chrome, Edge o Firefox para descargar videos +18, privados o evitar bloqueos sin exportar archivos manualmente.
                    </p>
                  </div>
                </div>

                <select
                  value={settings.cookiesFromBrowser || 'none'}
                  onChange={(e) =>
                    onChange({
                      ...settings,
                      cookiesFromBrowser: e.target.value as BrowserCookieSource,
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-semibold text-neutral-900 dark:text-white focus:outline-none cursor-pointer"
                >
                  {browserCookieOptions.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Current cookies.txt Status */}
              <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-900/60 border border-neutral-300 dark:border-neutral-800 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`p-2 rounded-lg ${
                      cookieInfo?.hasCookies
                        ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400'
                        : 'bg-neutral-200 dark:bg-neutral-800 text-neutral-500'
                    }`}
                  >
                    <FileText className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-neutral-900 dark:text-white block">
                      {cookieInfo?.hasCookies ? 'Archivo cookies.txt Activo' : 'Sin archivo cookies.txt'}
                    </span>
                    <span className="text-[10.5px] text-neutral-500 dark:text-neutral-400">
                      {cookieInfo?.hasCookies
                        ? `Detectado (${(cookieInfo.size / 1024).toFixed(1)} KB). Prioridad activa.`
                        : 'Opcional si usas sesión de navegador o entorno cloud.'}
                    </span>
                  </div>
                </div>

                {cookieInfo?.hasCookies && (
                  <button
                    onClick={handleDeleteCookies}
                    className="p-1.5 px-2 text-[11px] font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Eliminar</span>
                  </button>
                )}
              </div>

              {cookieStatusMsg && (
                <div className="p-2.5 rounded-lg text-xs font-medium bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 border border-neutral-300 dark:border-neutral-700 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>{cookieStatusMsg}</span>
                </div>
              )}

              {/* Upload file or paste box */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider">
                    Subir o Pegar cookies.txt (Netscape)
                  </label>

                  <label className="text-[11px] font-semibold text-lime-600 dark:text-lime-400 hover:underline cursor-pointer flex items-center gap-1">
                    <Upload className="w-3 h-3" />
                    <span>Subir archivo .txt</span>
                    <input type="file" accept=".txt" className="hidden" onChange={handleFileUpload} />
                  </label>
                </div>

                <textarea
                  value={cookieText}
                  onChange={(e) => setCookieText(e.target.value)}
                  placeholder={`# Netscape HTTP Cookie File\n.youtube.com\tTRUE\t/\tTRUE\t...\tSAPISID\t...`}
                  rows={4}
                  className="w-full text-[11px] font-mono p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-200 focus:outline-none focus:border-lime-500 resize-none"
                />

                <div className="flex justify-end">
                  <button
                    onClick={() => handleSaveCookies(cookieText)}
                    disabled={!cookieText.trim() || isSavingCookie}
                    className="px-4 py-1.5 bg-lime-500 hover:bg-lime-400 disabled:opacity-40 disabled:cursor-not-allowed text-neutral-950 font-bold text-xs rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer shadow-sm"
                  >
                    <Check className="w-3.5 h-3.5 stroke-[3px]" />
                    <span>{isSavingCookie ? 'Guardando...' : 'Guardar cookies.txt'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-neutral-300 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/60 flex items-center justify-end gap-3 shrink-0">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-gradient-to-r from-lime-500 to-emerald-500 text-neutral-950 rounded-lg text-xs font-bold shadow-md hover:from-lime-400 hover:to-emerald-400 transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <Check className="w-4 h-4 stroke-[3px]" />
            Guardar y Aplicar
          </button>
        </div>
      </div>
    </div>
  );
}
