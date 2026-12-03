import React, { useState, useEffect } from 'react';
import {
  X,
  Video,
  Music,
  Check,
  Download,
  Volume2,
  ShieldAlert,
  Subtitles,
  Image as ImageIcon,
} from 'lucide-react';
import { VideoMetadata, AvailableFormat, SmartModeSettings } from '../types';

interface FormatSelectorModalProps {
  metadata: VideoMetadata | null;
  onClose: () => void;
  onOpenCookies?: () => void;
  defaultSettings?: Pick<SmartModeSettings, 'embedThumbnail' | 'downloadSubtitles' | 'mp4Compatibility'>;
  onConfirm: (
    metadata: VideoMetadata,
    format: AvailableFormat,
    customOptions: {
      trimmedRange?: { start: string; end: string };
      reframingOutput?: 'none' | '916_crop' | '916_letterbox';
      customID3?: { title: string; artist: string; album: string };
      scheduledTime?: number;
      isToneCreator?: boolean;
      downloadSubtitles?: boolean;
      embedThumbnail?: boolean;
      mp4Compatibility?: boolean;
    }
  ) => void;
}

export default function FormatSelectorModal({
  metadata,
  onClose,
  onOpenCookies,
  defaultSettings,
  onConfirm,
}: FormatSelectorModalProps) {
  const [mediaType, setMediaType] = useState<'video' | 'audio'>('video');
  const [selectedFormatId, setSelectedFormatId] = useState<string>('');

  const [enableTrim, setEnableTrim] = useState(false);
  const [trimStart, setTrimStart] = useState('00:00');
  const [trimEnd, setTrimEnd] = useState('');
  const [enableTone, setEnableTone] = useState(false);

  const [reframingStyle, setReframingStyle] = useState<'none' | '916_crop' | '916_letterbox'>('none');

  const [enableID3, setEnableID3] = useState(false);
  const [id3Title, setId3Title] = useState('');
  const [id3Artist, setId3Artist] = useState('');
  const [id3Album, setId3Album] = useState('RS Downloader Pro');
  const [namingPattern, setNamingPattern] = useState('{artist} - {title}');

  const [enableScheduler, setEnableScheduler] = useState(false);
  const [schedulerDelay, setSchedulerDelay] = useState<number>(0);

  const [downloadSubtitles, setDownloadSubtitles] = useState(false);
  const [embedThumbnail, setEmbedThumbnail] = useState(true);
  const [mp4Compatibility, setMp4Compatibility] = useState(true);

  useEffect(() => {
    if (metadata) {
      setMediaType('video');

      const videoFormats = metadata.formats.filter((f) => f.type === 'video');
      const recommendedVideo =
        videoFormats.find((f) => f.isRecommended) ||
        videoFormats.find((f) => f.qualityValue === '1080p') ||
        videoFormats[0];

      if (recommendedVideo) {
        setSelectedFormatId(recommendedVideo.id);
      } else if (metadata.formats.length > 0) {
        setSelectedFormatId(metadata.formats[0].id);
      }

      setTrimStart('00:00');
      setTrimEnd(metadata.durationString || '01:00');
      setId3Title(metadata.title);
      setId3Artist(metadata.author);
      setId3Album('RS Downloader Pro');
      setEnableTrim(false);
      setEnableTone(false);
      setReframingStyle('none');
      setEnableID3(false);
      setEnableScheduler(false);
      setSchedulerDelay(10);
      setDownloadSubtitles(Boolean(defaultSettings?.downloadSubtitles));
      setEmbedThumbnail(defaultSettings?.embedThumbnail !== false);
      setMp4Compatibility(defaultSettings?.mp4Compatibility !== false);
    }
  }, [metadata, defaultSettings]);

  if (!metadata) return null;

  const handleSelectMediaType = (type: 'video' | 'audio') => {
    setMediaType(type);
    const filtered = metadata.formats.filter((f) => f.type === type);
    if (type === 'video') {
      const rec =
        filtered.find((f) => f.isRecommended) ||
        filtered.find((f) => f.qualityValue === '1080p') ||
        filtered[0];
      if (rec) setSelectedFormatId(rec.id);
    } else {
      const recAudio =
        filtered.find((f) => f.isRecommended) ||
        filtered.find((f) => f.qualityValue === '320k') ||
        filtered[0];
      if (recAudio) setSelectedFormatId(recAudio.id);
    }
  };

  const chosenFormat = metadata.formats.find((f) => f.id === selectedFormatId) || metadata.formats[0];

  const handleConfirm = () => {
    const chosen = chosenFormat;
    if (chosen) {
      let finalMetadata = { ...metadata };

      if (enableID3 && id3Title) {
        if (namingPattern === '{artist} - {title}') {
          finalMetadata.title = `${id3Artist || finalMetadata.author} - ${id3Title}`;
        } else if (namingPattern === '{title} [{quality}]') {
          finalMetadata.title = `${id3Title} [${chosen.qualityValue}]`;
        } else {
          finalMetadata.title = `${id3Title} - RSDownloader`;
        }
      }

      const customOptions = {
        trimmedRange: enableTrim ? { start: trimStart, end: trimEnd } : undefined,
        reframingOutput: reframingStyle !== 'none' ? reframingStyle : undefined,
        customID3: enableID3 ? { title: id3Title, artist: id3Artist, album: id3Album } : undefined,
        scheduledTime: enableScheduler
          ? Date.now() + (schedulerDelay === 99999 ? 30000 : Math.max(5, schedulerDelay) * 1000)
          : undefined,
        isToneCreator: enableTrim && enableTone,
        downloadSubtitles: chosen.type === 'video' ? downloadSubtitles : false,
        embedThumbnail,
        mp4Compatibility: chosen.format === 'mp4' ? mp4Compatibility : false,
      };

      onConfirm(finalMetadata, chosen, customOptions);
    }
  };

  return (
    <div
      id="format-picker-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 dark:bg-black/75 backdrop-blur-sm p-4 animate-fade-in"
    >
      <div
        id="format-picker-modal"
        className="w-full max-w-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
      >
        {/* Header */}
        <div className="p-5 border-b border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/40 flex items-center justify-between shrink-0">
          <div>
            <span className="text-[10px] text-lime-700 dark:text-lime-400 font-mono font-bold uppercase tracking-wider block">
              Análisis Completado
            </span>
            <h3 className="font-bold text-neutral-900 dark:text-white text-base">
              Selecciona Calidad y Formato
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4 overflow-y-auto flex-1">
          {/* Metadata preview banner */}
          <div className="flex gap-4 items-center bg-neutral-50 dark:bg-neutral-950/50 p-3 rounded-xl border border-neutral-200 dark:border-neutral-800">
            {metadata.thumbnailUrl ? (
              <img
                src={metadata.thumbnailUrl}
                alt={metadata.title}
                className="w-24 h-14 object-cover rounded-lg shrink-0 border border-neutral-300 dark:border-neutral-800"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-24 h-14 rounded-lg bg-neutral-200 dark:bg-neutral-800 flex items-center justify-center shrink-0">
                <Video className="w-6 h-6 text-neutral-500" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <h4 className="text-sm font-bold text-neutral-900 dark:text-white truncate">
                {metadata.title}
              </h4>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate mt-0.5 tabular-nums">
                {metadata.author} · {metadata.durationString}
                {metadata.viewsString ? ` · ${metadata.viewsString}` : ''}
              </p>
            </div>
          </div>

          {metadata.requiresCookies && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/25 border border-amber-300 dark:border-amber-800/50 flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span className="text-amber-900 dark:text-amber-200 text-[11px] leading-snug">
                  {metadata.cookieNotice ||
                    'Esta plataforma solicitó verificación anti-bot. Activa cookies de tu navegador o sube cookies.txt.'}
                </span>
              </div>
              {onOpenCookies && (
                <button
                  type="button"
                  onClick={onOpenCookies}
                  className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-neutral-950 font-bold text-[10.5px] shrink-0 cursor-pointer"
                >
                  Configurar Cookies
                </button>
              )}
            </div>
          )}

          {/* Media Type Tabs (Video vs Audio) */}
          <div className="grid grid-cols-2 gap-2 p-1 bg-neutral-100 dark:bg-neutral-950 rounded-xl border border-neutral-200 dark:border-neutral-800">
            <button
              type="button"
              onClick={() => handleSelectMediaType('video')}
              className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
                mediaType === 'video'
                  ? 'bg-white dark:bg-neutral-900 text-neutral-950 dark:text-white shadow-sm border border-neutral-300 dark:border-neutral-700'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
              }`}
            >
              <Video className="w-4 h-4 text-lime-600 dark:text-lime-400 shrink-0" />
              <span>Video (MP4 / MKV)</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectMediaType('audio')}
              className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
                mediaType === 'audio'
                  ? 'bg-white dark:bg-neutral-900 text-neutral-950 dark:text-white shadow-sm border border-neutral-300 dark:border-neutral-700'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
              }`}
            >
              <Music className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Audio (MP3 / FLAC / WAV)</span>
            </button>
          </div>

          {/* Formats and Quality Selector Grid */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider block">
                {mediaType === 'video' ? 'Calidades Disponibles' : 'Formatos de Audio'}
              </label>
              <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                {mediaType === 'video'
                  ? 'Fusión automática de video y audio estéreo'
                  : 'Extracción directa con bitrate real'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-56 overflow-y-auto pr-1">
              {metadata.formats
                .filter((f) => f.type === mediaType)
                .map((fmt) => {
                  const isVideo = fmt.type === 'video';
                  const isSelected = selectedFormatId === fmt.id;
                  const isRecommended = !!fmt.isRecommended;

                  return (
                    <button
                      key={fmt.id}
                      type="button"
                      onClick={() => setSelectedFormatId(fmt.id)}
                      className={`p-3 rounded-xl border text-left flex items-start gap-2.5 transition-all outline-none cursor-pointer relative ${
                        isSelected
                          ? 'bg-lime-50/80 dark:bg-lime-950/40 border-lime-500 text-neutral-900 dark:text-white shadow-sm ring-1 ring-lime-500/40'
                          : isRecommended
                            ? 'bg-white dark:bg-neutral-900 border-lime-400/50 dark:border-lime-700/50 text-neutral-800 dark:text-neutral-200 hover:border-lime-500'
                            : 'bg-white dark:bg-neutral-900 border-neutral-300 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800/50'
                      }`}
                    >
                      <div
                        className={`p-2 rounded-lg mt-0.5 shrink-0 ${
                          isSelected
                            ? 'bg-lime-500 text-neutral-950'
                            : isRecommended
                              ? 'bg-lime-100 dark:bg-lime-950 text-lime-700 dark:text-lime-400'
                              : 'bg-neutral-200 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400'
                        }`}
                      >
                        {isVideo ? <Video className="w-4 h-4" /> : <Music className="w-4 h-4" />}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-bold block truncate font-sans">
                            {fmt.qualityLabel}
                          </span>
                          {isRecommended && (
                            <span className="text-[10px] font-bold text-lime-700 dark:text-lime-400">
                              ★ Recomendada
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2 mt-1 text-[10.5px] text-neutral-600 dark:text-neutral-400 font-mono tabular-nums">
                          <span className="font-bold uppercase">{fmt.format}</span>
                          <span>·</span>
                          <span>~{fmt.estimatedSizeMb} MB</span>
                        </div>

                        {isVideo && (
                          <div className="flex items-center gap-1 mt-1 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                            <Volume2 className="w-3 h-3 shrink-0" />
                            <span>{fmt.formatNote || 'Audio estéreo sincronizado'}</span>
                          </div>
                        )}
                        {!isVideo && fmt.formatNote && (
                          <span className="text-[10px] text-neutral-500 dark:text-neutral-400 block truncate mt-0.5">
                            {fmt.formatNote}
                          </span>
                        )}
                      </div>

                      <div className="self-center shrink-0 ml-1">
                        {isSelected ? (
                          <div className="w-4 h-4 rounded-full bg-lime-500 text-neutral-950 flex items-center justify-center">
                            <Check className="w-3 h-3 stroke-[3]" />
                          </div>
                        ) : (
                          <div className="w-4 h-4 rounded-full border border-neutral-400 dark:border-neutral-700"></div>
                        )}
                      </div>
                    </button>
                  );
                })}
            </div>
          </div>

          {/* Media Delivery Options (Subtitles, Cover Art, Universal MP4) */}
          <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-950/60 border border-neutral-200 dark:border-neutral-800 flex flex-wrap gap-x-5 gap-y-2 text-[11px] text-neutral-700 dark:text-neutral-300">
            <label className="flex items-center gap-1.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={embedThumbnail}
                onChange={(e) => setEmbedThumbnail(e.target.checked)}
                className="accent-lime-500 rounded cursor-pointer"
              />
              <ImageIcon className="w-3.5 h-3.5 text-neutral-500" />
              <span>Incrustar carátula y metadatos</span>
            </label>

            {mediaType === 'video' && (
              <>
                <label className="flex items-center gap-1.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={downloadSubtitles}
                    onChange={(e) => setDownloadSubtitles(e.target.checked)}
                    className="accent-lime-500 rounded cursor-pointer"
                  />
                  <Subtitles className="w-3.5 h-3.5 text-neutral-500" />
                  <span>
                    Subtítulos ES/EN
                    {metadata.subtitlesAvailable && metadata.subtitlesAvailable.length > 0
                      ? ` (${metadata.subtitlesAvailable.slice(0, 3).join(', ')})`
                      : ''}
                  </span>
                </label>

                {chosenFormat?.format === 'mp4' && (
                  <label className="flex items-center gap-1.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={mp4Compatibility}
                      onChange={(e) => setMp4Compatibility(e.target.checked)}
                      className="accent-lime-500 rounded cursor-pointer"
                    />
                    <span>MP4 Universal (Audio AAC)</span>
                  </label>
                )}
              </>
            )}
          </div>

          {/* ADVANCED PRO TOOLS PANEL */}
          <div className="border-t border-neutral-200 dark:border-neutral-800 pt-4 space-y-3">
            <span className="text-xs font-extrabold text-neutral-600 dark:text-neutral-300 uppercase tracking-wider block">
              Herramientas Avanzadas FFmpeg
            </span>

            <div className="grid grid-cols-1 gap-2.5">
              {/* 1. Recorte Pre-Descarga & Creador de Tonos */}
              <div className="p-3 bg-white dark:bg-neutral-900/40 rounded-xl border border-neutral-300 dark:border-neutral-800 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <span className="text-xs font-bold text-neutral-800 dark:text-neutral-200 block">
                      Recorte Pre-Descarga & Tonos
                    </span>
                    <span className="text-[10.5px] text-neutral-500 block leading-tight">
                      Extrae un fragmento exacto usando FFmpeg al terminar.
                    </span>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={enableTrim}
                      onChange={(e) => setEnableTrim(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-neutral-300 dark:bg-neutral-800 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-lime-500"></div>
                  </label>
                </div>

                {enableTrim && (
                  <div className="grid grid-cols-2 gap-2 text-xs pt-2.5 border-t border-neutral-200 dark:border-neutral-800 animate-fade-in">
                    <div className="space-y-1">
                      <span className="text-[10px] text-neutral-500 dark:text-neutral-400 uppercase font-bold block">
                        Inicio (MM:SS)
                      </span>
                      <input
                        type="text"
                        value={trimStart}
                        onChange={(e) => setTrimStart(e.target.value)}
                        className="w-full bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-800 rounded-lg px-2.5 py-1.5 text-xs text-neutral-800 dark:text-neutral-200 font-mono outline-none focus:border-lime-500/50"
                      />
                    </div>
                    <div className="space-y-1">
                      <span className="text-[10px] text-neutral-500 dark:text-neutral-400 uppercase font-bold block">
                        Fin (MM:SS)
                      </span>
                      <input
                        type="text"
                        value={trimEnd}
                        onChange={(e) => setTrimEnd(e.target.value)}
                        className="w-full bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-800 rounded-lg px-2.5 py-1.5 text-xs text-neutral-800 dark:text-neutral-200 font-mono outline-none focus:border-lime-500/50"
                      />
                    </div>

                    <div className="col-span-2 flex items-center justify-between mt-1 bg-neutral-100/60 dark:bg-neutral-950/40 p-2.5 rounded-lg border border-neutral-200 dark:border-neutral-800">
                      <div className="space-y-0.5 pr-2">
                        <span className="text-[11px] text-neutral-800 dark:text-neutral-200 font-bold block">
                          Modo Tono / Ringtone (Máx. 38s con fade-out)
                        </span>
                        <span className="text-[9.5px] text-neutral-500 block leading-tight">
                          Normaliza el volumen y aplica desvanecimiento suave al final.
                        </span>
                      </div>
                      <input
                        type="checkbox"
                        checked={enableTone}
                        onChange={(e) => setEnableTone(e.target.checked)}
                        className="accent-lime-500 w-4 h-4 rounded cursor-pointer shrink-0"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* 2. Re-framing Vertical Automático */}
              {mediaType === 'video' && (
                <div className="p-3 bg-white dark:bg-neutral-900/40 rounded-xl border border-neutral-300 dark:border-neutral-800 flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <span className="text-xs font-bold text-neutral-800 dark:text-neutral-200 block">
                      Re-encuadre Vertical 9:16 (Shorts / Reels)
                    </span>
                    <span className="text-[10.5px] text-neutral-500 block leading-tight">
                      Convierte video horizontal 16:9 a formato vertical 1080x1920 con FFmpeg.
                    </span>
                  </div>
                  <select
                    value={reframingStyle}
                    onChange={(e) => setReframingStyle(e.target.value as any)}
                    className="bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-800 rounded-lg text-xs p-1.5 text-neutral-800 dark:text-neutral-200 font-bold focus:outline-none shrink-0 cursor-pointer"
                  >
                    <option value="none">Original (Sin recorte)</option>
                    <option value="916_crop">Recorte Central 9:16</option>
                    <option value="916_letterbox">Fondo Desenfocado 9:16</option>
                  </select>
                </div>
              )}

              {/* 3. Editor de Metadatos */}
              <div className="p-3 bg-white dark:bg-neutral-900/40 rounded-xl border border-neutral-300 dark:border-neutral-800 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <span className="text-xs font-bold text-neutral-800 dark:text-neutral-200 block">
                      Etiquetas ID3 & Patrón de Nombre
                    </span>
                    <span className="text-[10.5px] text-neutral-500 block leading-tight">
                      Personaliza título, artista, álbum y nombre de archivo.
                    </span>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={enableID3}
                      onChange={(e) => setEnableID3(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-neutral-300 dark:bg-neutral-800 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-lime-500"></div>
                  </label>
                </div>

                {enableID3 && (
                  <div className="space-y-2.5 text-xs pt-2.5 border-t border-neutral-200 dark:border-neutral-800 animate-fade-in">
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={id3Title}
                        onChange={(e) => setId3Title(e.target.value)}
                        placeholder="Título"
                        className="w-full bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-800 rounded-lg px-2.5 py-1.5 text-xs text-neutral-800 dark:text-neutral-200 outline-none focus:border-lime-500/50"
                      />
                      <input
                        type="text"
                        value={id3Artist}
                        onChange={(e) => setId3Artist(e.target.value)}
                        placeholder="Artista"
                        className="w-full bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-800 rounded-lg px-2.5 py-1.5 text-xs text-neutral-800 dark:text-neutral-200 outline-none focus:border-lime-500/50"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={id3Album}
                        onChange={(e) => setId3Album(e.target.value)}
                        placeholder="Álbum"
                        className="w-full bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-800 rounded-lg px-2.5 py-1.5 text-xs text-neutral-800 dark:text-neutral-200 outline-none focus:border-lime-500/50"
                      />
                      <select
                        value={namingPattern}
                        onChange={(e) => setNamingPattern(e.target.value)}
                        className="w-full bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-800 rounded-lg px-2.5 py-1.5 text-neutral-800 dark:text-neutral-200 font-semibold outline-none cursor-pointer text-xs"
                      >
                        <option value="{artist} - {title}">Artista - Título</option>
                        <option value="{title} [{quality}]">Título [Calidad]</option>
                        <option value="{title} - RSDownloader">Título - RSDownloader</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>

              {/* 4. Programador */}
              <div className="p-3 bg-white dark:bg-neutral-900/40 rounded-xl border border-neutral-300 dark:border-neutral-800 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <span className="text-xs font-bold text-neutral-800 dark:text-neutral-200 block">
                      Programar inicio de descarga
                    </span>
                    <span className="text-[10.5px] text-neutral-500 block leading-tight">
                      Pospone automáticamente el arranque en la cola.
                    </span>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={enableScheduler}
                      onChange={(e) => setEnableScheduler(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-neutral-300 dark:bg-neutral-800 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-lime-500"></div>
                  </label>
                </div>

                {enableScheduler && (
                  <div className="flex items-center justify-between gap-4 text-xs pt-2 border-t border-neutral-200 dark:border-neutral-800">
                    <span className="text-[11px] text-neutral-600 dark:text-neutral-400 font-semibold">
                      Retardar por:
                    </span>
                    <select
                      value={schedulerDelay}
                      onChange={(e) => setSchedulerDelay(Number(e.target.value))}
                      className="bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-800 rounded-lg text-xs p-1.5 text-neutral-800 dark:text-neutral-200 font-bold focus:outline-none cursor-pointer"
                    >
                      <option value={10}>10 segundos</option>
                      <option value={30}>30 segundos</option>
                      <option value={180}>3 minutos</option>
                      <option value={600}>10 minutos</option>
                      <option value={1800}>30 minutos</option>
                      <option value={3600}>1 hora</option>
                    </select>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/60 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <span className="text-[10.5px] text-neutral-500 leading-normal">
            *Los pesos mostrados son estimaciones antes de la fusión FFmpeg.
          </span>
          <div className="flex items-center justify-end gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 border border-neutral-300 dark:border-neutral-800 rounded-lg text-xs font-semibold text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              onClick={handleConfirm}
              className="px-5 py-2 bg-gradient-to-r from-lime-500 to-emerald-500 text-neutral-950 font-extrabold text-xs rounded-lg shadow-sm hover:from-lime-400 hover:to-emerald-400 transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>
                Descargar {chosenFormat?.qualityValue?.toUpperCase() || (mediaType === 'video' ? 'Video' : 'Audio')} (
                {chosenFormat?.format?.toUpperCase() || 'MP4'})
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
