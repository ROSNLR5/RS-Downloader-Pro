import React, { useState } from 'react';
import {
  X,
  Cpu,
  Code2,
  Layers,
  ShieldCheck,
  Atom,
  Zap,
  Flame,
  MousePointerClick,
  Info,
  Github,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  DownloadCloud,
  ChevronRight,
} from 'lucide-react';
import { getAppVersion } from '../utils/version';

interface AboutModalProps {
  isOpen: boolean;
  onClose: () => void;
  onManualUpdateCheck?: () => void;
}

export default function AboutModal({ isOpen, onClose, onManualUpdateCheck }: AboutModalProps) {
  const [activeTab, setActiveTab] = useState<'tech' | 'licencias' | 'github'>('tech');

  const [repoOwner] = useState('ROSNLR5');
  const [repoName] = useState('RS-Downloader-Pro');
  const [updateCheckState, setUpdateCheckState] = useState<
    'idle' | 'checking' | 'latest' | 'new-version' | 'error'
  >('idle');
  const [checkMessage, setCheckMessage] = useState('');

  const checkGitHubUpdates = async () => {
    if (onManualUpdateCheck) {
      onManualUpdateCheck();
      onClose();
      return;
    }

    setUpdateCheckState('checking');
    setCheckMessage('Consultando GitHub Releases...');

    try {
      const response = await fetch(
        `https://api.github.com/repos/${repoOwner}/${repoName}/releases/latest`
      );
      if (response.ok) {
        const data = await response.json();
        const latestTag = data.tag_name || '';
        const cleanLatest = latestTag.replace(/[^0-9.]/g, '');
        const cleanCurrent = getAppVersion();

        if (cleanLatest && cleanLatest !== cleanCurrent) {
          setUpdateCheckState('new-version');
          setCheckMessage(
            `Nueva versión detectada: ${latestTag} disponible en GitHub (actual: v${cleanCurrent}).`
          );
        } else {
          setUpdateCheckState('latest');
          setCheckMessage(`Tu versión v${cleanCurrent} es la más reciente disponible.`);
        }
      } else {
        const cleanCurrent = getAppVersion();
        setUpdateCheckState('latest');
        setCheckMessage(
          `El repositorio github.com/${repoOwner}/${repoName} es privado o aún no tiene un Release público (versión actual: v${cleanCurrent}).`
        );
      }
    } catch {
      setUpdateCheckState('error');
      setCheckMessage('No se pudo conectar con GitHub. Verifica tu conexión a Internet.');
    }
  };

  if (!isOpen) return null;

  return (
    <div
      id="about-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/40 dark:bg-black/80 backdrop-blur-sm p-4 animate-fade-in"
    >
      <div
        id="about-modal"
        className="w-full max-w-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
      >
        {/* Top bar */}
        <div className="px-5 py-4 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950/40 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 text-neutral-700 dark:text-neutral-300">
            <Info className="w-4 h-4 text-lime-600 dark:text-lime-400" />
            <span className="text-xs font-bold">Acerca de RS Downloader Pro</span>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-800 text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white transition-colors cursor-pointer"
            title="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 sm:p-6 space-y-6 overflow-y-auto flex-1 text-neutral-800 dark:text-neutral-200">
          {/* Hero Section */}
          <div className="flex flex-col sm:flex-row items-center gap-5 pb-5 border-b border-neutral-200 dark:border-neutral-800">
            <div
              id="pro-engine-icon"
              className="w-16 h-16 rounded-2xl bg-lime-500 flex flex-col items-center justify-center text-neutral-950 shadow-sm shrink-0 select-none"
            >
              <span className="text-2xl font-black tracking-tighter leading-none">RS</span>
              <span className="text-[8px] font-mono font-bold tracking-widest uppercase mt-0.5">
                PRO
              </span>
            </div>

            <div className="text-center sm:text-left space-y-1 min-w-0">
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 justify-center sm:justify-start">
                <h1 className="text-xl font-extrabold tracking-tight text-neutral-900 dark:text-white">
                  RS Downloader Pro
                </h1>
                <span className="text-xs font-mono text-neutral-500 dark:text-neutral-400 tabular-nums">
                  Versión {getAppVersion()}
                </span>
              </div>
              <p className="text-xs text-neutral-600 dark:text-neutral-400 max-w-lg leading-relaxed">
                Gestor de descargas multimedia para Windows 10/11 y web equipado con motor multihilo, descarga de listas completas, fusión automática con FFmpeg y herramientas de edición rápida.
              </p>
            </div>
          </div>

          {/* 2-Column Info Grid */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
            {/* Left Column: Creator */}
            <div className="md:col-span-5 space-y-3">
              <h4 className="text-xs font-bold text-neutral-500 dark:text-neutral-400">
                Desarrollado por
              </h4>

              <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-950/60 border border-neutral-200 dark:border-neutral-800 space-y-3">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-lime-700 dark:text-lime-400 text-[11px] font-semibold">
                    <Cpu className="w-3.5 h-3.5" />
                    <span>Arquitecto de Sistemas</span>
                  </div>
                  <h3 className="text-base font-bold text-neutral-900 dark:text-white">
                    Ing. Rosmer Santaella
                  </h3>
                  <p className="text-[11px] text-neutral-600 dark:text-neutral-400 leading-relaxed">
                    Especialista Full-Stack e ingeniería de rendimiento enfocada en herramientas de escritorio fluidas y fiables.
                  </p>
                </div>

                <div className="border-t border-neutral-200 dark:border-neutral-800 pt-3 space-y-2 text-[11px] text-neutral-600 dark:text-neutral-300">
                  <p>1. Fusión HD y audio MP3/AAC/FLAC/WAV con FFmpeg</p>
                  <p>2. Descarga multihilo y listas de reproducción en cola</p>
                  <p>3. Recorte temporal, formato vertical 9:16 y etiquetas ID3</p>
                </div>
              </div>
            </div>

            {/* Right Column: Tabs */}
            <div className="md:col-span-7 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h4 className="text-xs font-bold text-neutral-500 dark:text-neutral-400">
                  Ficha Técnica
                </h4>

                <div className="flex rounded-lg bg-neutral-100 dark:bg-neutral-950 p-0.5 border border-neutral-200 dark:border-neutral-800">
                  <button
                    onClick={() => setActiveTab('tech')}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                      activeTab === 'tech'
                        ? 'bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white shadow-xs'
                        : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                    }`}
                  >
                    Tecnologías
                  </button>
                  <button
                    onClick={() => setActiveTab('licencias')}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                      activeTab === 'licencias'
                        ? 'bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white shadow-xs'
                        : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                    }`}
                  >
                    Licencias
                  </button>
                  <button
                    onClick={() => setActiveTab('github')}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                      activeTab === 'github'
                        ? 'bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white shadow-xs'
                        : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                    }`}
                  >
                    Actualizaciones
                  </button>
                </div>
              </div>

              {activeTab === 'tech' && (
                <div id="tech-tab-content" className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 animate-fade-in">
                  {[
                    { name: 'Electron + Windows', desc: 'Empaquetado nativo compatible desde Windows 10 x64', icon: Atom },
                    { name: 'Motor yt-dlp + Node', desc: 'Cascada de clientes adaptativa y extracción multihilo', icon: Zap },
                    { name: 'FFmpeg Multimedia', desc: 'Fusión 4K, recorte, vertical 9:16 y conversión de audio', icon: Layers },
                    { name: 'React + TypeScript', desc: 'Interfaz reactiva con telemetría en tiempo real (SSE)', icon: Code2 },
                    { name: 'Tailwind CSS', desc: 'Tema claro y oscuro adaptativo de alta legibilidad', icon: Flame },
                    { name: 'Auto-Updater', desc: 'Detección automática de nuevas versiones en GitHub', icon: MousePointerClick },
                  ].map((tech) => {
                    const TechIcon = tech.icon;
                    return (
                      <div
                        key={tech.name}
                        className="p-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-950/50 flex gap-2.5 items-start"
                      >
                        <div className="p-1.5 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-lime-600 dark:text-lime-400 shrink-0">
                          <TechIcon className="w-4 h-4" />
                        </div>
                        <div className="space-y-0.5 min-w-0">
                          <h5 className="text-xs font-bold text-neutral-900 dark:text-white">
                            {tech.name}
                          </h5>
                          <p className="text-[10.5px] text-neutral-600 dark:text-neutral-400 leading-snug">
                            {tech.desc}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {activeTab === 'licencias' && (
                <div
                  id="licenses-tab-content"
                  className="p-4 bg-neutral-50 dark:bg-neutral-950/60 rounded-xl border border-neutral-200 dark:border-neutral-800 space-y-3 text-xs animate-fade-in"
                >
                  <p className="text-neutral-600 dark:text-neutral-400">
                    Componentes integrados bajo licencias estándar de código abierto:
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
                    <div>
                      <span className="font-bold text-neutral-900 dark:text-white flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-lime-600 dark:text-lime-400" />
                        MIT / Apache 2.0
                      </span>
                      <p className="text-neutral-500 dark:text-neutral-400 mt-0.5">
                        React, Vite, Electron, Express, Lucide y utilidades TypeScript.
                      </p>
                    </div>
                    <div>
                      <span className="font-bold text-neutral-900 dark:text-white flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-lime-600 dark:text-lime-400" />
                        LGPL / Unlicense
                      </span>
                      <p className="text-neutral-500 dark:text-neutral-400 mt-0.5">
                        Motores binarios FFmpeg y yt-dlp para procesamiento local.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'github' && (
                <div
                  id="github-tab-content"
                  className="p-4 bg-neutral-50 dark:bg-neutral-950/60 rounded-xl border border-neutral-200 dark:border-neutral-800 space-y-3 text-xs animate-fade-in"
                >
                  <div className="flex items-center gap-2">
                    <Github className="w-4 h-4 text-neutral-800 dark:text-neutral-200" />
                    <span className="font-bold text-neutral-900 dark:text-white">
                      Repositorio de Actualizaciones
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="text-[10px] font-bold text-neutral-500 block mb-1">
                        Propietario
                      </span>
                      <div className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 font-mono text-[11px]">
                        {repoOwner}
                      </div>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-neutral-500 block mb-1">
                        Repositorio
                      </span>
                      <div className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 font-mono text-[11px]">
                        {repoName}
                      </div>
                    </div>
                  </div>

                  {updateCheckState !== 'idle' && (
                    <div className="p-2.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 flex items-start gap-2 text-[11px]">
                      {updateCheckState === 'checking' && (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin text-neutral-500 shrink-0 mt-0.5" />
                      )}
                      {updateCheckState === 'latest' && (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                      )}
                      {updateCheckState === 'new-version' && (
                        <DownloadCloud className="w-3.5 h-3.5 text-lime-500 shrink-0 mt-0.5" />
                      )}
                      {updateCheckState === 'error' && (
                        <AlertCircle className="w-3.5 h-3.5 text-red-500 shrink-0 mt-0.5" />
                      )}
                      <span>{checkMessage}</span>
                    </div>
                  )}

                  <div className="flex justify-end">
                    <button
                      onClick={checkGitHubUpdates}
                      disabled={updateCheckState === 'checking'}
                      className="px-4 py-2 rounded-lg text-xs font-bold bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 hover:opacity-90 flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <span>
                        {updateCheckState === 'checking' ? 'Consultando...' : 'Buscar Actualización'}
                      </span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950/40 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          <span className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400">
            © 2026 RS Downloader Pro
          </span>
          <button
            onClick={onClose}
            className="w-full sm:w-auto px-5 py-2 bg-lime-500 hover:bg-lime-400 text-neutral-950 font-bold text-xs rounded-xl transition-colors cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
