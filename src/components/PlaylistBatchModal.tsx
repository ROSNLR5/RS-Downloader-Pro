import React, { useState, useEffect } from 'react';
import {
  X,
  ListVideo,
  Link2,
  CheckSquare,
  Square,
  RefreshCw,
  Download,
  Film,
  Music,
  AlertCircle,
  Subtitles,
  Image as ImageIcon,
} from 'lucide-react';
import { PlaylistEntry, BrowserCookieSource } from '../types';

export interface BatchDownloadOptions {
  format: 'mp4' | 'mkv' | 'mp3' | 'm4a' | 'flac' | 'wav';
  qualityValue: string;
  formatId: string;
  qualityLabel: string;
  type: 'video' | 'audio';
  downloadSubtitles: boolean;
  embedThumbnail: boolean;
  mp4Compatibility: boolean;
}

interface PlaylistBatchModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: 'playlist' | 'multi-url';
  initialPlaylistUrl?: string;
  initialUrlsText?: string;
  cookiesFromBrowser?: BrowserCookieSource;
  onConfirmBatch: (items: PlaylistEntry[], options: BatchDownloadOptions) => void;
}

const PRESET_PROFILES: Array<{
  id: string;
  label: string;
  format: 'mp4' | 'mkv' | 'mp3' | 'm4a' | 'flac' | 'wav';
  qualityValue: string;
  formatId: string;
  type: 'video' | 'audio';
}> = [
  {
    id: '1080p_mp4',
    label: '1080p Full HD · MP4 (Recomendada)',
    format: 'mp4',
    qualityValue: '1080p',
    formatId: 'bestvideo[height<=1080]+bestaudio/best[height<=1080]',
    type: 'video',
  },
  {
    id: '2160p_mp4',
    label: '4K Ultra HD (2160p) · MP4',
    format: 'mp4',
    qualityValue: '2160p',
    formatId: 'bestvideo[height<=2160]+bestaudio/best[height<=2160]',
    type: 'video',
  },
  {
    id: '2160p_mkv',
    label: '4K / Máxima · MKV Sin Pérdida',
    format: 'mkv',
    qualityValue: '2160p_mkv',
    formatId: 'bestvideo[height<=2160]+bestaudio/best__mkv',
    type: 'video',
  },
  {
    id: '720p_mp4',
    label: '720p HD · MP4 Compacto',
    format: 'mp4',
    qualityValue: '720p',
    formatId: 'bestvideo[height<=720]+bestaudio/best[height<=720]',
    type: 'video',
  },
  {
    id: 'mp3_320',
    label: 'MP3 Ultra Calidad (320 kbps)',
    format: 'mp3',
    qualityValue: '320k',
    formatId: 'bestaudio_mp3_320',
    type: 'audio',
  },
  {
    id: 'm4a_aac',
    label: 'M4A Original (AAC)',
    format: 'm4a',
    qualityValue: 'm4a_original',
    formatId: 'bestaudio_m4a',
    type: 'audio',
  },
  {
    id: 'flac',
    label: 'FLAC Audio Sin Pérdida',
    format: 'flac',
    qualityValue: 'flac',
    formatId: 'bestaudio_flac',
    type: 'audio',
  },
  {
    id: 'wav',
    label: 'WAV PCM (Estudio Sin Comprimir)',
    format: 'wav',
    qualityValue: 'wav',
    formatId: 'bestaudio_wav',
    type: 'audio',
  },
];

export default function PlaylistBatchModal({
  isOpen,
  onClose,
  initialMode = 'multi-url',
  initialPlaylistUrl = '',
  initialUrlsText = '',
  cookiesFromBrowser = 'none',
  onConfirmBatch,
}: PlaylistBatchModalProps) {
  const [mode, setMode] = useState<'playlist' | 'multi-url'>(initialMode);
  const [playlistUrl, setPlaylistUrl] = useState(initialPlaylistUrl);
  const [playlistTitle, setPlaylistTitle] = useState('');
  const [playlistAuthor, setPlaylistAuthor] = useState('');
  const [entries, setEntries] = useState<PlaylistEntry[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [multiUrlText, setMultiUrlText] = useState(initialUrlsText);
  const [selectedProfileId, setSelectedProfileId] = useState('1080p_mp4');
  const [downloadSubtitles, setDownloadSubtitles] = useState(false);
  const [embedThumbnail, setEmbedThumbnail] = useState(true);
  const [mp4Compatibility, setMp4Compatibility] = useState(true);

  useEffect(() => {
    if (!isOpen) return;
    setMode(initialMode);
    setErrorMsg(null);
    if (initialPlaylistUrl) {
      setPlaylistUrl(initialPlaylistUrl);
    }
    if (initialUrlsText) {
      setMultiUrlText(initialUrlsText);
    }
    if (initialMode === 'playlist' && initialPlaylistUrl) {
      analyzePlaylist(initialPlaylistUrl);
    }
  }, [isOpen, initialMode, initialPlaylistUrl, initialUrlsText]);

  const analyzePlaylist = async (targetUrl?: string) => {
    const url = (targetUrl ?? playlistUrl).trim();
    if (!url.startsWith('http')) {
      setErrorMsg('Introduce una URL de lista de reproducción o canal válida.');
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);
    setEntries([]);
    setSelectedIds(new Set());

    try {
      const res = await fetch('/api/analyze-playlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, cookiesFromBrowser }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo cargar la lista.');
      }

      const list: PlaylistEntry[] = data.entries || [];
      if (list.length === 0) {
        setErrorMsg('No se encontraron videos públicos en esta lista.');
      } else {
        setPlaylistTitle(data.title || 'Lista de Reproducción');
        setPlaylistAuthor(data.uploader || '');
        setEntries(list);
        setSelectedIds(new Set(list.map((item) => item.id)));
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error analizando la lista.');
    } finally {
      setIsLoading(false);
    }
  };

  const parsedMultiUrls: PlaylistEntry[] = React.useMemo(() => {
    const lines = multiUrlText
      .split(/[\r\n,\s]+/)
      .map((l) => l.trim())
      .filter((l) => /^https?:\/\//i.test(l));
    const unique: string[] = Array.from(new Set<string>(lines)).slice(0, 50);
    return unique.map((u, idx) => {
      let label = u;
      try {
        const parsed = new URL(u);
        const v = parsed.searchParams.get('v');
        label = v ? `Video ${parsed.hostname.replace('www.', '')} (${v})` : `${parsed.hostname.replace('www.', '')}${parsed.pathname.substring(0, 32)}`;
      } catch {}
      return {
        id: `batch_${idx}`,
        title: label,
        url: u,
        durationString: '--:--',
        durationSeconds: 0,
        thumbnailUrl: '',
        uploader: 'Cola múltiple',
      };
    });
  }, [multiUrlText]);

  if (!isOpen) return null;

  const activeProfile = PRESET_PROFILES.find((p) => p.id === selectedProfileId) || PRESET_PROFILES[0];

  const toggleItem = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const toggleAll = () => {
    if (selectedIds.size === entries.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(entries.map((e) => e.id)));
    }
  };

  const selectedPlaylistEntries = entries.filter((e) => selectedIds.has(e.id));
  const itemsToEnqueue = mode === 'playlist' ? selectedPlaylistEntries : parsedMultiUrls;

  const handleConfirm = () => {
    if (itemsToEnqueue.length === 0) return;
    onConfirmBatch(itemsToEnqueue, {
      format: activeProfile.format,
      qualityValue: activeProfile.qualityValue,
      formatId: activeProfile.formatId,
      qualityLabel: activeProfile.label,
      type: activeProfile.type,
      downloadSubtitles: activeProfile.type === 'video' ? downloadSubtitles : false,
      embedThumbnail,
      mp4Compatibility,
    });
    onClose();
  };

  return (
    <div
      id="playlist-batch-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/30 dark:bg-black/70 backdrop-blur-sm p-4 animate-fade-in"
    >
      <div
        id="playlist-batch-modal"
        className="w-full max-w-2xl bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between bg-neutral-50 dark:bg-neutral-900/70 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-lime-100 dark:bg-lime-950 text-lime-700 dark:text-lime-400 border border-lime-300 dark:border-lime-800/40">
              <ListVideo className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-neutral-900 dark:text-white text-base">
                Descarga por Lotes & Listas de Reproducción
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Extrae playlists completas o pega múltiples URLs de golpe en la cola Turbo
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-800 text-neutral-500 hover:text-neutral-900 dark:hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-neutral-200 dark:border-neutral-800 px-5 bg-white dark:bg-neutral-950/40 gap-2 shrink-0 overflow-x-auto">
          <button
            type="button"
            onClick={() => setMode('multi-url')}
            className={`py-2.5 px-3 text-xs font-bold border-b-2 flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              mode === 'multi-url'
                ? 'border-lime-500 text-lime-700 dark:text-lime-400 bg-lime-50/40 dark:bg-lime-950/20'
                : 'border-transparent text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>Múltiples Enlaces (Lote)</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('playlist')}
            className={`py-2.5 px-3 text-xs font-bold border-b-2 flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              mode === 'playlist'
                ? 'border-lime-500 text-lime-700 dark:text-lime-400 bg-lime-50/40 dark:bg-lime-950/20'
                : 'border-transparent text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
            }`}
          >
            <ListVideo className="w-3.5 h-3.5" />
            <span>Lista de Reproducción / Canal</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {mode === 'multi-url' ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-neutral-700 dark:text-neutral-300">
                  Pega hasta 50 enlaces (uno por línea)
                </label>
                <span className="text-xs font-mono font-bold text-lime-700 dark:text-lime-400 tabular-nums">
                  {parsedMultiUrls.length} enlaces detectados
                </span>
              </div>
              <textarea
                value={multiUrlText}
                onChange={(e) => setMultiUrlText(e.target.value)}
                rows={7}
                placeholder={`https://www.youtube.com/watch?v=...\nhttps://www.tiktok.com/@usuario/video/...\nhttps://www.instagram.com/reel/...`}
                className="w-full p-3 rounded-xl border border-neutral-300 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 text-xs font-mono text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-lime-500 resize-none"
              />
              {parsedMultiUrls.length > 0 && (
                <div className="max-h-32 overflow-y-auto border border-neutral-200 dark:border-neutral-800 rounded-xl divide-y divide-neutral-200 dark:divide-neutral-800/70">
                  {parsedMultiUrls.map((item, idx) => (
                    <div
                      key={item.id}
                      className="px-3 py-1.5 text-[11px] flex items-center justify-between gap-2 text-neutral-700 dark:text-neutral-300"
                    >
                      <span className="truncate font-medium">
                        {idx + 1}. {item.url}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={playlistUrl}
                  onChange={(e) => setPlaylistUrl(e.target.value)}
                  placeholder="https://www.youtube.com/playlist?list=..."
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 text-xs text-neutral-900 dark:text-white focus:outline-none focus:border-lime-500"
                />
                <button
                  type="button"
                  onClick={() => analyzePlaylist()}
                  disabled={isLoading || !playlistUrl.trim()}
                  className="px-4 py-2 rounded-xl bg-lime-500 hover:bg-lime-400 disabled:opacity-50 text-neutral-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                  <span>{isLoading ? 'Analizando...' : 'Analizar Lista'}</span>
                </button>
              </div>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/40 text-xs text-red-700 dark:text-red-400 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {entries.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between bg-neutral-50 dark:bg-neutral-950/60 px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-800">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-neutral-900 dark:text-white truncate">
                        {playlistTitle}
                      </p>
                      <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                        {playlistAuthor ? `${playlistAuthor} · ` : ''}
                        <span className="tabular-nums">
                          {selectedIds.size} de {entries.length} seleccionados
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={toggleAll}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-neutral-200 dark:bg-neutral-800 hover:bg-neutral-300 dark:hover:bg-neutral-700 text-neutral-800 dark:text-neutral-200 cursor-pointer shrink-0"
                    >
                      {selectedIds.size === entries.length ? 'Deseleccionar todos' : 'Seleccionar todos'}
                    </button>
                  </div>

                  <div className="max-h-56 overflow-y-auto border border-neutral-200 dark:border-neutral-800 rounded-xl divide-y divide-neutral-200 dark:divide-neutral-800/70">
                    {entries.map((item) => {
                      const checked = selectedIds.has(item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => toggleItem(item.id)}
                          className={`w-full px-3 py-2 flex items-center gap-3 text-left transition-colors cursor-pointer ${
                            checked
                              ? 'bg-lime-50/40 dark:bg-lime-950/15'
                              : 'hover:bg-neutral-50 dark:hover:bg-neutral-800/40'
                          }`}
                        >
                          {checked ? (
                            <CheckSquare className="w-4 h-4 text-lime-600 dark:text-lime-400 shrink-0" />
                          ) : (
                            <Square className="w-4 h-4 text-neutral-400 shrink-0" />
                          )}
                          {item.thumbnailUrl ? (
                            <img
                              src={item.thumbnailUrl}
                              alt=""
                              className="w-12 h-7 object-cover rounded border border-neutral-300 dark:border-neutral-700 shrink-0"
                              referrerPolicy="no-referrer"
                            />
                          ) : null}
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-neutral-900 dark:text-white truncate">
                              {item.title}
                            </p>
                            <p className="text-[10.5px] text-neutral-500 dark:text-neutral-400 truncate">
                              {item.uploader}
                            </p>
                          </div>
                          <span className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400 tabular-nums shrink-0">
                            {item.durationString}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Batch Format & Options */}
          <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-950/60 border border-neutral-200 dark:border-neutral-800 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="text-xs font-bold text-neutral-800 dark:text-neutral-200 flex items-center gap-1.5">
                {activeProfile.type === 'video' ? (
                  <Film className="w-3.5 h-3.5 text-lime-600 dark:text-lime-400" />
                ) : (
                  <Music className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                )}
                <span>Formato de salida para todo el lote:</span>
              </span>
              <select
                value={selectedProfileId}
                onChange={(e) => setSelectedProfileId(e.target.value)}
                className="bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-neutral-900 dark:text-white focus:outline-none cursor-pointer"
              >
                {PRESET_PROFILES.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap gap-4 pt-1 border-t border-neutral-200 dark:border-neutral-800/80 text-[11px] text-neutral-700 dark:text-neutral-300">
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

              {activeProfile.type === 'video' && (
                <>
                  <label className="flex items-center gap-1.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={downloadSubtitles}
                      onChange={(e) => setDownloadSubtitles(e.target.checked)}
                      className="accent-lime-500 rounded cursor-pointer"
                    />
                    <Subtitles className="w-3.5 h-3.5 text-neutral-500" />
                    <span>Subtítulos incrustados (ES/EN)</span>
                  </label>

                  {activeProfile.format === 'mp4' && (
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
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/70 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
            La cola ejecutará las descargas respetando el límite simultáneo configurado.
          </span>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-neutral-300 dark:border-neutral-700 rounded-xl text-xs font-semibold text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-800 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={itemsToEnqueue.length === 0}
              className="px-5 py-2 bg-gradient-to-r from-lime-500 to-emerald-500 hover:from-lime-400 hover:to-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed text-neutral-950 font-extrabold text-xs rounded-xl shadow-sm flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Encolar {itemsToEnqueue.length} {itemsToEnqueue.length === 1 ? 'descarga' : 'descargas'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
