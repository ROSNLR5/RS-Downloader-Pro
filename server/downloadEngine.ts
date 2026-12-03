import { execFile, spawn, ChildProcess } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { EventEmitter } from 'events';

export type ServerJobStatus =
  | 'queued'
  | 'analyzing'
  | 'downloading'
  | 'merging'
  | 'processing'
  | 'paused'
  | 'completed'
  | 'failed';

export interface StartJobPayload {
  id?: string;
  url: string;
  title: string;
  format: string;
  formatId: string;
  qualityValue?: string;
  estimatedSizeMb?: number;
  destFolder?: string;
  speedLimitKbps?: number;
  concurrentFragments?: number;
  maxConcurrentDownloads?: number;
  cookiesFromBrowser?: string;
  embedThumbnail?: boolean;
  downloadSubtitles?: boolean;
  mp4Compatibility?: boolean;
  trimmedRange?: { start: string; end: string };
  reframingOutput?: 'none' | '916_crop' | '916_letterbox';
  customID3?: { title: string; artist: string; album: string };
  isToneCreator?: boolean;
  scheduledTime?: number;
}

export interface JobProgressUpdate {
  id: string;
  status: ServerJobStatus;
  progress: number;
  downloadedBytes: number;
  totalBytes: number;
  currentSpeedMbps: number;
  etaSeconds: number;
  phaseMessage: string;
  errorMessage?: string;
  outputPath?: string;
  readyForBrowserDownload?: boolean;
  completedAt?: number;
}

interface InternalJob extends JobProgressUpdate {
  payload: StartJobPayload;
  process?: ChildProcess;
  pausedByUser?: boolean;
  cancelledByUser?: boolean;
  strategyIndex: number;
  resolvedTargetPath: string;
  isDirectLocalSave: boolean;
  scheduleTimer?: ReturnType<typeof setTimeout>;
  createdAt: number;
}

// ============================================================================
// PATH & RUNTIME HELPERS
// ============================================================================

export function sanitizeFilename(name: string): string {
  if (!name || typeof name !== 'string') return 'video_descargado';
  return (
    name
      .replace(/[\x00-\x1f\x80-\x9f]/g, '')
      .replace(/[\\/:*?"<>|#%&{}$!~`+=\[\]^]/g, '_')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/^\.+|\.+$/g, '')
      .substring(0, 110) || 'video_descargado'
  );
}

export function cleanupFiles(filePaths: string[]) {
  filePaths.forEach((fp) => {
    if (!fp) return;
    const candidates = [fp, `${fp}.part`, `${fp}.ytdl`];
    for (const c of candidates) {
      try {
        if (fs.existsSync(c)) fs.unlinkSync(c);
      } catch (_) {}
    }
  });
}

function ensureExecutableIfUnix(filePath: string): string {
  if (process.platform !== 'win32') {
    try {
      fs.accessSync(filePath, fs.constants.X_OK);
    } catch {
      try {
        fs.chmodSync(filePath, 0o755);
      } catch (_) {}
    }
  }
  return filePath;
}

export function getYtDlpPath(): string {
  const isWin = process.platform === 'win32';
  const binName = isWin ? 'yt-dlp.exe' : 'yt-dlp';
  const currentDir = process.cwd();

  const paths = [
    path.join(currentDir, 'bin', binName),
    path.join(currentDir, binName),
    path.join(currentDir, 'resources', 'bin', binName),
    path.join(currentDir, '..', '..', 'bin', binName),
    path.join(process.env.APP_ROOT || currentDir, 'bin', binName),
  ];

  if ((process as any).resourcesPath) {
    paths.push(path.join((process as any).resourcesPath, 'bin', binName));
  }

  for (const p of paths) {
    if (fs.existsSync(p)) return ensureExecutableIfUnix(p);
  }

  return binName;
}

export function getFfmpegPath(): string {
  const isWin = process.platform === 'win32';
  const binName = isWin ? 'ffmpeg.exe' : 'ffmpeg';

  const searchPaths: string[] = [
    path.join(process.cwd(), 'bin', binName),
    path.join(process.cwd(), binName),
    path.join(process.cwd(), 'resources', 'bin', binName),
    path.join(process.env.APP_ROOT || process.cwd(), 'bin', binName),
  ];

  if ((process as any).resourcesPath) {
    searchPaths.push(path.join((process as any).resourcesPath, 'bin', binName));
  }

  if (isWin) {
    searchPaths.push(
      'C:\\ffmpeg\\bin\\ffmpeg.exe',
      'C:\\ProgramData\\chocolatey\\bin\\ffmpeg.exe',
      'C:\\Program Files\\ffmpeg\\bin\\ffmpeg.exe'
    );
  } else {
    searchPaths.push('/usr/bin/ffmpeg', '/usr/local/bin/ffmpeg', '/opt/homebrew/bin/ffmpeg');
  }

  for (const p of searchPaths) {
    if (fs.existsSync(p)) return ensureExecutableIfUnix(p);
  }

  return binName;
}

export function getNodeRuntimePath(): string | null {
  const execBase = path.basename(process.execPath).toLowerCase();
  if (execBase === 'node' || execBase === 'node.exe') {
    return process.execPath;
  }

  const candidates =
    process.platform === 'win32'
      ? [
          'C:\\Program Files\\nodejs\\node.exe',
          'C:\\Program Files (x86)\\nodejs\\node.exe',
          path.join(process.cwd(), 'bin', 'node.exe'),
        ]
      : ['/usr/local/bin/node', '/usr/bin/node', '/opt/homebrew/bin/node'];

  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return null;
}

export function getWritableAppDataDir(): string {
  const base =
    process.platform === 'win32'
      ? process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming')
      : path.join(os.homedir(), '.config');
  const appDir = path.join(base, 'RS Downloader Pro');
  try {
    if (!fs.existsSync(appDir)) {
      fs.mkdirSync(appDir, { recursive: true });
    }
  } catch (_) {}
  return appDir;
}

export function getDefaultDownloadDir(): string {
  return path.join(os.homedir(), 'Downloads', 'RSDownloader');
}

export function getAllCookiePaths(): string[] {
  return [
    path.join(getWritableAppDataDir(), 'cookies.txt'),
    path.join(process.cwd(), 'cookies.txt'),
    path.join(process.cwd(), 'bin', 'cookies.txt'),
  ];
}

export function getCookiesPath(): string | null {
  for (const p of getAllCookiePaths()) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

export function getWritableCookiesTargetPath(): string {
  return path.join(getWritableAppDataDir(), 'cookies.txt');
}

export async function checkDependency(
  cmd: string,
  name: string
): Promise<{ available: boolean; path: string; version: string | null; message: string }> {
  return new Promise((resolve) => {
    const isFfmpeg = name.toLowerCase().includes('ffmpeg');
    const isNode = name.toLowerCase().includes('node');
    const versionFlag = isFfmpeg ? '-version' : isNode ? '-v' : '--version';
    execFile(cmd, [versionFlag], { timeout: 3500 }, (err, stdout, stderr) => {
      if (err) {
        resolve({
          available: false,
          path: cmd,
          version: null,
          message: `No se pudo ejecutar ${name} (${stderr?.trim() || err.message}).`,
        });
      } else {
        const text = (stdout || '').trim();
        const firstLine = text.split('\n')[0].trim();
        let version = firstLine;

        if (isFfmpeg) {
          const match = firstLine.match(/version\s+([^\s,]+)/i);
          version = match ? match[1] : firstLine.substring(0, 25);
        } else {
          version = firstLine.substring(0, 25);
        }

        resolve({
          available: true,
          path: cmd,
          version: version || 'Detectado',
          message: `${name} operativo y verificado.`,
        });
      }
    });
  });
}

// ============================================================================
// EXTRACTOR CLIENT CASCADE & RESILIENCE (4K Video Downloader Plus Architecture)
// ============================================================================

interface ExtractionStrategy {
  name: string;
  extraArgs: string[];
}

function getExtractionStrategies(url: string): ExtractionStrategy[] {
  const isYoutube = url.includes('youtube.com') || url.includes('youtu.be');
  if (!isYoutube) {
    return [
      { name: 'native_extractor', extraArgs: [] },
      {
        name: 'impersonate_web',
        extraArgs: ['--add-header', 'Referer:' + new URL(url).origin],
      },
    ];
  }

  return [
    {
      name: 'youtube_smart_default',
      extraArgs: [],
    },
    {
      name: 'youtube_android_vr_tv',
      extraArgs: ['--extractor-args', 'youtube:player_client=android_vr,tv,web'],
    },
    {
      name: 'youtube_ios_mweb',
      extraArgs: ['--extractor-args', 'youtube:player_client=ios,mweb'],
    },
  ];
}

function buildCommonYtDlpArgs(options: {
  url: string;
  strategyIndex?: number;
  cookiesFromBrowser?: string;
}): string[] {
  const ffmpegPath = getFfmpegPath();
  const nodePath = getNodeRuntimePath();
  const cookiesPath = getCookiesPath();
  const strategies = getExtractionStrategies(options.url);
  const strategy = strategies[(options.strategyIndex || 0) % strategies.length];

  const args: string[] = [
    '--ffmpeg-location',
    ffmpegPath,
    '--no-warnings',
    '--no-check-certificates',
    '--geo-bypass',
    '--socket-timeout',
    '20',
    '--retries',
    '4',
    '--fragment-retries',
    '4',
    '--user-agent',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    '--add-header',
    'Accept-Language:es-ES,es;q=0.9,en;q=0.8',
  ];

  if (nodePath) {
    args.push('--js-runtimes', `node:${nodePath}`);
  }

  if (strategy.extraArgs.length > 0) {
    args.push(...strategy.extraArgs);
  }

  // Cookies priority: explicit cookies.txt first, then browser session cookies if configured
  if (cookiesPath) {
    args.push('--cookies', cookiesPath);
  } else if (options.cookiesFromBrowser && options.cookiesFromBrowser !== 'none') {
    args.push('--cookies-from-browser', options.cookiesFromBrowser);
  }

  return args;
}

export async function fetchOEmbedMetadata(
  url: string
): Promise<{ title?: string; author?: string; thumbnail?: string } | null> {
  try {
    if (url.includes('youtube.com') || url.includes('youtu.be')) {
      const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(oembedUrl, { signal: controller.signal });
      clearTimeout(timeout);
      if (res.ok) {
        const data = (await res.json()) as any;
        return {
          title: data.title,
          author: data.author_name,
          thumbnail: data.thumbnail_url,
        };
      }
    }
  } catch (_) {}
  return null;
}

function runExecFilePromise(
  cmd: string,
  args: string[],
  timeoutMs = 22000
): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { maxBuffer: 1024 * 1024 * 60, timeout: timeoutMs }, (err, stdout, stderr) => {
      if (err) {
        reject(Object.assign(err, { stderr, stdout }));
      } else {
        resolve({ stdout, stderr });
      }
    });
  });
}

function detectSource(url: string, extractor?: string): string {
  const ext = (extractor || '').toLowerCase();
  if (ext.includes('youtube') || url.includes('youtube.com') || url.includes('youtu.be')) return 'youtube';
  if (ext.includes('tiktok') || url.includes('tiktok.com')) return 'tiktok';
  if (ext.includes('instagram') || url.includes('instagram.com')) return 'instagram';
  if (ext.includes('twitter') || url.includes('twitter.com') || url.includes('x.com')) return 'twitter';
  if (ext.includes('facebook') || url.includes('facebook.com') || url.includes('fb.watch')) return 'facebook';
  if (ext.includes('twitch') || url.includes('twitch.tv')) return 'twitch';
  if (ext.includes('vimeo') || url.includes('vimeo.com')) return 'vimeo';
  if (ext.includes('soundcloud') || url.includes('soundcloud.com')) return 'soundcloud';
  return 'generic';
}

function formatDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return '00:00';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export async function analyzeUrlResilient(url: string, cookiesFromBrowser?: string) {
  const ytdlp = getYtDlpPath();
  const strategies = getExtractionStrategies(url);
  let rawMetadata: any = null;
  let usedStrategy = strategies[0].name;
  let lastErrorText = '';

  for (let i = 0; i < strategies.length; i++) {
    const commonArgs = buildCommonYtDlpArgs({
      url,
      strategyIndex: i,
      cookiesFromBrowser,
    });
    const analyzeArgs = [...commonArgs, '-J', '--no-playlist', url];

    try {
      const { stdout } = await runExecFilePromise(ytdlp, analyzeArgs, 20000);
      rawMetadata = JSON.parse(stdout);
      usedStrategy = strategies[i].name;
      break;
    } catch (err: any) {
      lastErrorText = String(err?.stderr || err?.message || '');
      // If cookies-from-browser failed because browser isn't installed/locked, don't loop blindly with it
      if (lastErrorText.includes('could not find') && lastErrorText.includes('cookies')) {
        break;
      }
    }
  }

  const cookiesPath = getCookiesPath();
  const hasAnyCookies = Boolean(cookiesPath || (cookiesFromBrowser && cookiesFromBrowser !== 'none'));

  if (!rawMetadata) {
    const oembed = await fetchOEmbedMetadata(url);
    let videoTitle = oembed?.title || 'Video Multimedia HD';
    let author = oembed?.author || 'Canal de Video';
    let thumbnail = oembed?.thumbnail || '';

    if (!oembed) {
      try {
        const parsed = new URL(url);
        const v = parsed.searchParams.get('v');
        if (v) {
          thumbnail = `https://img.youtube.com/vi/${v}/hqdefault.jpg`;
          videoTitle = `Video YouTube (${v})`;
        } else if (parsed.hostname.includes('youtu.be')) {
          const shortId = parsed.pathname.split('/').filter(Boolean)[0];
          if (shortId) {
            thumbnail = `https://img.youtube.com/vi/${shortId}/hqdefault.jpg`;
            videoTitle = `Video YouTube (${shortId})`;
          }
        } else {
          const parts = parsed.pathname.split('/').filter(Boolean);
          if (parts.length > 0) {
            videoTitle = `Video ${decodeURIComponent(parts[parts.length - 1]).substring(0, 40)}`;
          }
        }
      } catch (_) {}
    }

    const isBotCheck =
      lastErrorText.includes('Sign in to confirm') ||
      lastErrorText.includes('not a bot') ||
      lastErrorText.includes('logged-in');

    return {
      id: Math.random().toString(36).substring(2, 11),
      url,
      title: videoTitle,
      author,
      thumbnailUrl: thumbnail,
      durationString: '04:15',
      durationSeconds: 255,
      source: detectSource(url),
      viewsString: '',
      requiresCookies: isBotCheck && !hasAnyCookies,
      cookieNotice: isBotCheck
        ? 'La plataforma solicitó verificación anti-bot desde esta IP. Activa cookies de tu navegador o sube cookies.txt en Ajustes.'
        : 'No se pudo obtener el manifiesto completo; usando perfiles de compatibilidad adaptativos.',
      formats: [
        { id: 'bestvideo[height<=2160]+bestaudio/best', format: 'mp4', type: 'video', qualityLabel: '4K Ultra HD (2160p)', qualityValue: '2160p', estimatedSizeMb: 120.4, hasAudio: true, isRecommended: false, resolutionHeight: 2160, formatNote: 'Fusión video + audio AAC HQ' },
        { id: 'bestvideo[height<=1440]+bestaudio/best', format: 'mp4', type: 'video', qualityLabel: '2K Quad HD (1440p)', qualityValue: '1440p', estimatedSizeMb: 68.2, hasAudio: true, isRecommended: false, resolutionHeight: 1440, formatNote: 'Fusión video + audio AAC HQ' },
        { id: 'bestvideo[height<=1080]+bestaudio/best', format: 'mp4', type: 'video', qualityLabel: '1080p Full HD', qualityValue: '1080p', estimatedSizeMb: 36.5, hasAudio: true, isRecommended: true, resolutionHeight: 1080, formatNote: 'Audio AAC + H.264 compatible' },
        { id: 'bestvideo[height<=720]+bestaudio/best', format: 'mp4', type: 'video', qualityLabel: '720p HD', qualityValue: '720p', estimatedSizeMb: 21.0, hasAudio: true, isRecommended: false, resolutionHeight: 720, formatNote: 'Audio integrado original' },
        { id: 'bestvideo[height<=480]+bestaudio/best', format: 'mp4', type: 'video', qualityLabel: '480p SD', qualityValue: '480p', estimatedSizeMb: 12.4, hasAudio: true, isRecommended: false, resolutionHeight: 480, formatNote: 'Audio integrado original' },
        { id: 'bestvideo[height<=2160]+bestaudio/best__mkv', format: 'mkv', type: 'video', qualityLabel: '4K Ultra HD (MKV Sin Pérdida)', qualityValue: '2160p_mkv', estimatedSizeMb: 120.4, hasAudio: true, isRecommended: false, resolutionHeight: 2160, formatNote: 'Contenedor Matroska original VP9/AV1' },
        { id: 'bestaudio_mp3_320', format: 'mp3', type: 'audio', qualityLabel: 'MP3 Ultra Calidad (320 kbps)', qualityValue: '320k', estimatedSizeMb: 9.8, hasAudio: true, isRecommended: true, formatNote: 'Extracción estéreo máxima fidelidad' },
        { id: 'bestaudio_mp3_192', format: 'mp3', type: 'audio', qualityLabel: 'MP3 Estándar (192 kbps)', qualityValue: '192k', estimatedSizeMb: 5.9, hasAudio: true, isRecommended: false, formatNote: 'Balance óptimo peso/calidad' },
        { id: 'bestaudio_m4a', format: 'm4a', type: 'audio', qualityLabel: 'M4A Original (AAC)', qualityValue: 'm4a_original', estimatedSizeMb: 4.8, hasAudio: true, isRecommended: false, formatNote: 'Flujo de audio AAC sin recodificar' },
        { id: 'bestaudio_flac', format: 'flac', type: 'audio', qualityLabel: 'FLAC Audio Sin Pérdida', qualityValue: 'flac', estimatedSizeMb: 26.0, hasAudio: true, isRecommended: false, formatNote: 'Audio maestro sin compresión con pérdida' },
        { id: 'bestaudio_wav', format: 'wav', type: 'audio', qualityLabel: 'WAV PCM Sin Comprimir', qualityValue: 'wav', estimatedSizeMb: 42.0, hasAudio: true, isRecommended: false, formatNote: 'Audio de estudio compatible con edición' },
      ],
    };
  }

  let metadata = rawMetadata;
  if (metadata._type === 'playlist' && Array.isArray(metadata.entries) && metadata.entries.length > 0) {
    metadata = metadata.entries[0];
  }

  const source = detectSource(url, metadata.extractor);
  const title = metadata.title || 'Video Desconocido';
  const author = metadata.uploader || metadata.creator || metadata.channel || 'Canal Desconocido';
  const durationSeconds = metadata.duration || 0;
  const durationString = formatDuration(durationSeconds);
  const thumbnailUrl = metadata.thumbnail || '';
  const viewsString = metadata.view_count ? `${Number(metadata.view_count).toLocaleString()} vistas` : '';

  const subtitleLangs = new Set<string>();
  if (metadata.subtitles) Object.keys(metadata.subtitles).forEach((k) => subtitleLangs.add(k));
  if (metadata.automatic_captions) {
    if (metadata.automatic_captions.es) subtitleLangs.add('es');
    if (metadata.automatic_captions.en) subtitleLangs.add('en');
  }

  const rawFormats: any[] = metadata.formats || [];
  let bestAudioBitrate = 0;
  let bestAudioSizeMb = 0;
  let bestAudioStreamId = 'bestaudio';

  rawFormats.forEach((f: any) => {
    if (f.vcodec === 'none' && f.acodec !== 'none') {
      const abr = f.abr || f.tbr || 0;
      if (abr > bestAudioBitrate) {
        bestAudioBitrate = abr;
        bestAudioStreamId = f.format_id;
        const size = f.filesize || f.filesize_approx || 0;
        if (size > 0) {
          bestAudioSizeMb = Number((size / (1024 * 1024)).toFixed(1));
        }
      }
    }
  });

  if (bestAudioSizeMb === 0 && durationSeconds > 0) {
    bestAudioSizeMb = Number((((160 * 1024) / 8) * durationSeconds / (1024 * 1024)).toFixed(1));
  }

  const getFormatResolution = (f: any): number => {
    if (!f) return 0;
    const h = typeof f.height === 'number' ? f.height : parseInt(f.height || '0', 10);
    const w = typeof f.width === 'number' ? f.width : parseInt(f.width || '0', 10);
    if (w > 0 && h > 0) return Math.min(w, h);
    if (h > 0) return h;
    if (w > 0) return Math.round((w * 9) / 16);
    return 0;
  };

  const standardResolutions = [
    { height: 4320, label: '8K Ultra HD (4320p)', value: '4320p' },
    { height: 2160, label: '4K Ultra HD (2160p)', value: '2160p' },
    { height: 1440, label: '2K Quad HD (1440p)', value: '1440p' },
    { height: 1080, label: '1080p Full HD', value: '1080p' },
    { height: 720, label: '720p HD', value: '720p' },
    { height: 480, label: '480p SD', value: '480p' },
    { height: 360, label: '360p Estándar', value: '360p' },
    { height: 240, label: '240p Ligero', value: '240p' },
  ];

  const allAvailableTiers: any[] = [];

  for (const resTarget of standardResolutions) {
    const candidates = rawFormats.filter((f: any) => {
      if (f.vcodec === 'none') return false;
      const res = getFormatResolution(f);
      if (!res) return false;
      const tolerance = resTarget.height >= 1080 ? 60 : 35;
      return Math.abs(res - resTarget.height) <= tolerance;
    });

    if (candidates.length > 0) {
      candidates.sort((a: any, b: any) => {
        const aH264 = (a.vcodec || '').includes('avc1') ? 2 : a.ext === 'mp4' ? 1 : 0;
        const bH264 = (b.vcodec || '').includes('avc1') ? 2 : b.ext === 'mp4' ? 1 : 0;
        if (aH264 !== bH264) return bH264 - aH264;
        return (b.tbr || b.fps || 0) - (a.tbr || a.fps || 0);
      });

      const chosen = candidates[0];
      const alreadyHasAudio = chosen.acodec && chosen.acodec !== 'none';
      let videoMb = chosen.filesize
        ? chosen.filesize / (1024 * 1024)
        : chosen.filesize_approx
          ? chosen.filesize_approx / (1024 * 1024)
          : 0;

      if (videoMb === 0) {
        const bitrateKbps =
          chosen.tbr ||
          chosen.vbr ||
          (resTarget.height >= 2160
            ? 15000
            : resTarget.height >= 1440
              ? 7000
              : resTarget.height >= 1080
                ? 3500
                : resTarget.height >= 720
                  ? 1800
                  : resTarget.height >= 480
                    ? 900
                    : 500);
        videoMb = (((bitrateKbps * 1024) / 8) * (durationSeconds || 180)) / (1024 * 1024);
      }

      const totalEstimatedSizeMb = alreadyHasAudio
        ? Number(videoMb.toFixed(1))
        : Number((videoMb + bestAudioSizeMb).toFixed(1));

      const finalFormatId = alreadyHasAudio
        ? chosen.format_id
        : `${chosen.format_id}+${bestAudioStreamId}/bestvideo[height<=${resTarget.height}]+bestaudio/best`;

      const fpsLabel = chosen.fps && chosen.fps >= 50 ? ` · ${chosen.fps}fps` : '';

      allAvailableTiers.push({
        id: finalFormatId,
        format: 'mp4',
        type: 'video',
        qualityLabel: `${resTarget.label}${fpsLabel}`,
        qualityValue: resTarget.value,
        estimatedSizeMb: totalEstimatedSizeMb,
        hasAudio: true,
        formatNote: alreadyHasAudio ? 'Audio integrado original' : 'Fusión video + audio AAC HQ',
        fps: chosen.fps || 30,
        resolutionHeight: resTarget.height,
        videoCodec: chosen.vcodec,
        isRecommended: false,
      });
    }
  }

  if (allAvailableTiers.length === 0) {
    const videoOnly = rawFormats.filter((f: any) => f.vcodec !== 'none');
    const heightGroups = new Map<number, any>();
    for (const f of videoOnly) {
      const h = getFormatResolution(f) || 720;
      if (!heightGroups.has(h)) heightGroups.set(h, f);
    }
    const sortedHeights = Array.from(heightGroups.keys()).sort((a, b) => b - a);
    for (const h of sortedHeights) {
      const chosen = heightGroups.get(h);
      const hasAudio = chosen.acodec && chosen.acodec !== 'none';
      const size = (chosen.filesize || chosen.filesize_approx || 0) / (1024 * 1024);
      const totalMb = hasAudio ? size : size + bestAudioSizeMb;
      allAvailableTiers.push({
        id: hasAudio ? chosen.format_id : `${chosen.format_id}+${bestAudioStreamId}/best`,
        format: 'mp4',
        type: 'video',
        qualityLabel: `${h}p HD`,
        qualityValue: `${h}p`,
        estimatedSizeMb: Number(totalMb.toFixed(1)) || 20,
        hasAudio: true,
        formatNote: hasAudio ? 'Audio integrado' : 'Fusión video + audio AAC HQ',
        fps: chosen.fps || 30,
        resolutionHeight: h,
        isRecommended: false,
      });
    }
  }

  // Curate Video Qualities: 1080p recommended + up to 2 above + at least 2 below (min 4 total if available)
  allAvailableTiers.sort((a, b) => b.resolutionHeight - a.resolutionHeight);
  let finalVideoFormats: any[] = [];
  const index1080 = allAvailableTiers.findIndex((f) => f.resolutionHeight === 1080);

  if (index1080 !== -1) {
    const fmt1080 = { ...allAvailableTiers[index1080], isRecommended: true };
    const above1080 = allAvailableTiers.filter((f) => f.resolutionHeight > 1080);
    const selectedAbove = above1080.slice(-2);
    const below1080 = allAvailableTiers.filter((f) => f.resolutionHeight < 1080);
    const neededBelow = Math.max(2, 4 - 1 - selectedAbove.length);
    const selectedBelow = below1080.slice(0, neededBelow);
    finalVideoFormats = [...selectedAbove, fmt1080, ...selectedBelow];
  } else if (allAvailableTiers.length > 0) {
    const highestFmt = { ...allAvailableTiers[0], isRecommended: true };
    const remainingBelow = allAvailableTiers.slice(1, 4);
    finalVideoFormats = [highestFmt, ...remainingBelow];
  }

  if (finalVideoFormats.length < 4 && finalVideoFormats.length > 0) {
    const maxAvailable = finalVideoFormats[0].resolutionHeight || 720;
    const fallbackBrackets = [
      { h: 1080, label: '1080p Full HD', val: '1080p', factor: 1.0 },
      { h: 720, label: '720p HD', val: '720p', factor: 0.65 },
      { h: 480, label: '480p SD', val: '480p', factor: 0.4 },
      { h: 360, label: '360p Estándar', val: '360p', factor: 0.25 },
    ];
    const existingHeights = new Set(finalVideoFormats.map((f) => f.resolutionHeight));
    for (const fb of fallbackBrackets) {
      if (fb.h <= maxAvailable && !existingHeights.has(fb.h)) {
        finalVideoFormats.push({
          id: `bestvideo[height<=${fb.h}]+bestaudio/best[height<=${fb.h}]`,
          format: 'mp4',
          type: 'video',
          qualityLabel: fb.label,
          qualityValue: fb.val,
          estimatedSizeMb: Math.max(5, Math.round(finalVideoFormats[0].estimatedSizeMb * fb.factor * 10) / 10),
          hasAudio: true,
          formatNote: 'Fusión video + audio AAC HQ',
          fps: 30,
          resolutionHeight: fb.h,
          isRecommended: fb.h === 1080 || (fb.h === maxAvailable && !finalVideoFormats.some((f) => f.isRecommended)),
        });
        existingHeights.add(fb.h);
      }
    }
    finalVideoFormats.sort((a, b) => b.resolutionHeight - a.resolutionHeight);
  }

  // Add lossless MKV tier for highest available resolution (4K/2K/1080p)
  if (finalVideoFormats.length > 0) {
    const topTier = finalVideoFormats[0];
    finalVideoFormats.push({
      id: `bestvideo[height<=${topTier.resolutionHeight}]+bestaudio/best__mkv`,
      format: 'mkv',
      type: 'video',
      qualityLabel: `${topTier.qualityValue.toUpperCase()} Matroska (Sin Pérdida)`,
      qualityValue: `${topTier.qualityValue}_mkv`,
      estimatedSizeMb: topTier.estimatedSizeMb,
      hasAudio: true,
      formatNote: 'Remux directo VP9/AV1 + Opus en MKV',
      fps: topTier.fps || 30,
      resolutionHeight: topTier.resolutionHeight,
      isRecommended: false,
    });
  }

  const audioFormats: any[] = [];
  const mp3Size320 =
    durationSeconds > 0
      ? Number((((320 * 1024) / 8) * durationSeconds / (1024 * 1024)).toFixed(1))
      : bestAudioSizeMb > 0
        ? Number((bestAudioSizeMb * 1.5).toFixed(1))
        : 8.5;

  audioFormats.push({
    id: 'bestaudio_mp3_320',
    format: 'mp3',
    type: 'audio',
    qualityLabel: 'MP3 Ultra Calidad (320 kbps)',
    qualityValue: '320k',
    estimatedSizeMb: mp3Size320,
    hasAudio: true,
    formatNote: 'Extracción estéreo 320 kbps reales',
    isRecommended: true,
  });

  const mp3Size192 =
    durationSeconds > 0
      ? Number((((192 * 1024) / 8) * durationSeconds / (1024 * 1024)).toFixed(1))
      : bestAudioSizeMb > 0
        ? bestAudioSizeMb
        : 5.0;

  audioFormats.push({
    id: 'bestaudio_mp3_192',
    format: 'mp3',
    type: 'audio',
    qualityLabel: 'MP3 Estándar (192 kbps)',
    qualityValue: '192k',
    estimatedSizeMb: mp3Size192,
    hasAudio: true,
    formatNote: 'Balance óptimo tamaño/fidelidad',
    isRecommended: false,
  });

  audioFormats.push({
    id: 'bestaudio_m4a',
    format: 'm4a',
    type: 'audio',
    qualityLabel: 'M4A Original (AAC)',
    qualityValue: 'm4a_original',
    estimatedSizeMb: bestAudioSizeMb > 0 ? bestAudioSizeMb : 4.5,
    hasAudio: true,
    formatNote: 'Flujo AAC directo sin recodificar',
    isRecommended: false,
  });

  audioFormats.push({
    id: 'bestaudio_flac',
    format: 'flac',
    type: 'audio',
    qualityLabel: 'FLAC Sin Pérdida',
    qualityValue: 'flac',
    estimatedSizeMb: durationSeconds > 0 ? Number((mp3Size320 * 2.8).toFixed(1)) : 24.0,
    hasAudio: true,
    formatNote: 'Audio maestro Lossless',
    isRecommended: false,
  });

  audioFormats.push({
    id: 'bestaudio_wav',
    format: 'wav',
    type: 'audio',
    qualityLabel: 'WAV PCM (Estudio)',
    qualityValue: 'wav',
    estimatedSizeMb: durationSeconds > 0 ? Number((mp3Size320 * 4.4).toFixed(1)) : 38.0,
    hasAudio: true,
    formatNote: 'Audio sin compresión para edición',
    isRecommended: false,
  });

  const combinedFormats = [...finalVideoFormats, ...audioFormats];

  return {
    id: Math.random().toString(36).substring(2, 11),
    url,
    title,
    author,
    thumbnailUrl,
    durationString,
    durationSeconds,
    source,
    viewsString,
    subtitlesAvailable: Array.from(subtitleLangs),
    extractionStrategy: usedStrategy,
    formats: combinedFormats,
  };
}

export async function analyzePlaylistResilient(url: string, cookiesFromBrowser?: string) {
  const ytdlp = getYtDlpPath();
  const commonArgs = buildCommonYtDlpArgs({ url, strategyIndex: 0, cookiesFromBrowser });
  const args = [...commonArgs, '--flat-playlist', '-J', '--playlist-end', '50', url];

  const { stdout } = await runExecFilePromise(ytdlp, args, 25000);
  const data = JSON.parse(stdout);
  const rawEntries: any[] = Array.isArray(data.entries) ? data.entries : [];

  const entries = rawEntries
    .filter((e) => e && (e.url || e.id))
    .map((e, idx) => {
      const entryUrl = e.url?.startsWith('http')
        ? e.url
        : e.webpage_url || `https://www.youtube.com/watch?v=${e.id}`;
      const dur = Number(e.duration || 0);
      const thumb =
        e.thumbnails?.[0]?.url ||
        (e.id && entryUrl.includes('youtube.com')
          ? `https://i.ytimg.com/vi/${e.id}/hqdefault.jpg`
          : '');
      return {
        id: e.id || `entry_${idx}`,
        title: e.title || `Video #${idx + 1}`,
        url: entryUrl,
        durationSeconds: dur,
        durationString: formatDuration(dur),
        thumbnailUrl: thumb,
        uploader: e.uploader || e.channel || data.uploader || 'Canal',
      };
    });

  return {
    title: data.title || 'Lista de Reproducción',
    uploader: data.uploader || data.channel || 'Varios',
    count: entries.length,
    entries,
  };
}

// ============================================================================
// REAL-TIME DOWNLOAD JOB MANAGER (aTube Catcher Turbo + FFmpeg Pro Engine)
// ============================================================================

class DownloadJobManager extends EventEmitter {
  private jobs = new Map<string, InternalJob>();
  private maxConcurrent = 2;
  private tempBaseDir = path.join(os.tmpdir(), 'rs_downloader_jobs');

  constructor() {
    super();
    if (!fs.existsSync(this.tempBaseDir)) {
      fs.mkdirSync(this.tempBaseDir, { recursive: true });
    }
  }

  private isLocalWritableFolder(destFolder?: string): boolean {
    if (!destFolder || !destFolder.trim()) return false;
    const trimmed = destFolder.trim();
    if (process.platform === 'win32') {
      return /^[a-zA-Z]:[\\/]/.test(trimmed) || /^\\\\/.test(trimmed);
    }
    return trimmed.startsWith('/');
  }

  private resolveUniqueFilePath(dir: string, baseName: string, ext: string): string {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    let candidate = path.join(dir, `${baseName}.${ext}`);
    let counter = 1;
    while (fs.existsSync(candidate)) {
      candidate = path.join(dir, `${baseName} (${counter}).${ext}`);
      counter++;
    }
    return candidate;
  }

  private emitUpdate(job: InternalJob) {
    const snapshot: JobProgressUpdate = {
      id: job.id,
      status: job.status,
      progress: Number(job.progress.toFixed(1)),
      downloadedBytes: job.downloadedBytes,
      totalBytes: job.totalBytes,
      currentSpeedMbps: Number(job.currentSpeedMbps.toFixed(2)),
      etaSeconds: job.etaSeconds,
      phaseMessage: job.phaseMessage,
      errorMessage: job.errorMessage,
      outputPath: job.outputPath,
      readyForBrowserDownload: job.readyForBrowserDownload,
      completedAt: job.completedAt,
    };
    this.emit('update', snapshot);
  }

  public getAllSnapshots(): JobProgressUpdate[] {
    return Array.from(this.jobs.values()).map((j) => ({
      id: j.id,
      status: j.status,
      progress: Number(j.progress.toFixed(1)),
      downloadedBytes: j.downloadedBytes,
      totalBytes: j.totalBytes,
      currentSpeedMbps: Number(j.currentSpeedMbps.toFixed(2)),
      etaSeconds: j.etaSeconds,
      phaseMessage: j.phaseMessage,
      errorMessage: j.errorMessage,
      outputPath: j.outputPath,
      readyForBrowserDownload: j.readyForBrowserDownload,
      completedAt: j.completedAt,
    }));
  }

  public getJobFile(id: string): { path: string; filename: string } | null {
    const job = this.jobs.get(id);
    if (!job || !job.outputPath || !fs.existsSync(job.outputPath)) return null;
    return {
      path: job.outputPath,
      filename: path.basename(job.outputPath),
    };
  }

  public startJob(payload: StartJobPayload): JobProgressUpdate {
    if (payload.maxConcurrentDownloads && payload.maxConcurrentDownloads >= 1) {
      this.maxConcurrent = Math.min(4, payload.maxConcurrentDownloads);
    }

    const id = payload.id || Math.random().toString(36).substring(2, 11);
    const safeTitle = sanitizeFilename(payload.title || 'Video_Result');
    const extension = (payload.format || 'mp4').toLowerCase();

    const isDirectLocalSave = this.isLocalWritableFolder(payload.destFolder);
    const targetDir = isDirectLocalSave
      ? payload.destFolder!.trim()
      : path.join(this.tempBaseDir, id);

    const resolvedTargetPath = this.resolveUniqueFilePath(targetDir, safeTitle, extension);
    const estBytes = Math.round((payload.estimatedSizeMb || 25) * 1024 * 1024);

    const isScheduled = Boolean(payload.scheduledTime && payload.scheduledTime > Date.now());

    const job: InternalJob = {
      id,
      payload,
      status: 'queued',
      progress: 0,
      downloadedBytes: 0,
      totalBytes: estBytes,
      currentSpeedMbps: 0,
      etaSeconds: 0,
      phaseMessage: isScheduled ? 'Programada en cola' : 'En cola de descarga...',
      strategyIndex: 0,
      resolvedTargetPath,
      isDirectLocalSave,
      createdAt: Date.now(),
    };

    this.jobs.set(id, job);

    if (isScheduled && payload.scheduledTime) {
      const delayMs = Math.max(500, payload.scheduledTime - Date.now());
      job.scheduleTimer = setTimeout(() => {
        job.scheduleTimer = undefined;
        if (this.jobs.has(id) && job.status === 'queued') {
          this.processQueue();
        }
      }, delayMs);
    } else {
      this.processQueue();
    }

    this.emitUpdate(job);
    return this.getAllSnapshots().find((s) => s.id === id)!;
  }

  public forceStartJob(id: string): boolean {
    const job = this.jobs.get(id);
    if (!job) return false;
    if (job.scheduleTimer) {
      clearTimeout(job.scheduleTimer);
      job.scheduleTimer = undefined;
    }
    job.payload.scheduledTime = undefined;
    if (job.status === 'queued' || job.status === 'paused') {
      job.pausedByUser = false;
      this.executeJob(job);
    }
    return true;
  }

  private killProcessTree(proc?: ChildProcess, force = false) {
    if (!proc || proc.killed || !proc.pid) return;
    if (process.platform === 'win32') {
      try {
        spawn('taskkill', ['/pid', String(proc.pid), '/T', '/F'], { windowsHide: true });
      } catch (_) {
        try {
          proc.kill();
        } catch (_) {}
      }
    } else {
      try {
        proc.kill(force ? 'SIGKILL' : 'SIGTERM');
      } catch (_) {}
    }
  }

  public pauseJob(id: string): boolean {
    const job = this.jobs.get(id);
    if (!job) return false;
    job.pausedByUser = true;
    if (job.scheduleTimer) {
      clearTimeout(job.scheduleTimer);
      job.scheduleTimer = undefined;
    }
    this.killProcessTree(job.process, false);
    job.status = 'paused';
    job.currentSpeedMbps = 0;
    job.phaseMessage = 'Pausada (progreso guardado)';
    this.emitUpdate(job);
    this.processQueue();
    return true;
  }

  public resumeJob(id: string): boolean {
    const job = this.jobs.get(id);
    if (!job) return false;
    job.pausedByUser = false;
    job.status = 'queued';
    job.phaseMessage = 'Reanudando descarga...';
    this.emitUpdate(job);
    this.processQueue();
    return true;
  }

  public pauseAll(): number {
    let count = 0;
    for (const [id, job] of this.jobs.entries()) {
      if (['queued', 'analyzing', 'downloading', 'merging', 'processing'].includes(job.status)) {
        if (this.pauseJob(id)) count++;
      }
    }
    return count;
  }

  public resumeAll(): number {
    let count = 0;
    for (const [, job] of this.jobs.entries()) {
      if (job.status === 'paused') {
        job.pausedByUser = false;
        job.status = 'queued';
        job.phaseMessage = 'En cola para reanudar...';
        this.emitUpdate(job);
        count++;
      }
    }
    this.processQueue();
    return count;
  }

  public retryJob(id: string): boolean {
    const job = this.jobs.get(id);
    if (!job) return false;
    job.pausedByUser = false;
    job.cancelledByUser = false;
    job.errorMessage = undefined;
    job.strategyIndex = (job.strategyIndex + 1) % 3;
    job.status = 'queued';
    job.progress = 0;
    job.downloadedBytes = 0;
    job.phaseMessage = 'Reintentando con motor alternativo...';
    this.emitUpdate(job);
    this.processQueue();
    return true;
  }

  public removeJob(id: string): boolean {
    const job = this.jobs.get(id);
    if (!job) return false;
    job.cancelledByUser = true;
    if (job.scheduleTimer) {
      clearTimeout(job.scheduleTimer);
    }
    this.killProcessTree(job.process, true);
    if (!job.isDirectLocalSave) {
      cleanupFiles([job.resolvedTargetPath]);
      try {
        const dir = path.dirname(job.resolvedTargetPath);
        if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
      } catch (_) {}
    }
    this.jobs.delete(id);
    return true;
  }

  private processQueue() {
    const activeCount = Array.from(this.jobs.values()).filter((j) =>
      ['analyzing', 'downloading', 'merging', 'processing'].includes(j.status)
    ).length;

    if (activeCount >= this.maxConcurrent) return;

    const now = Date.now();
    const nextQueued = Array.from(this.jobs.values())
      .filter(
        (j) =>
          j.status === 'queued' &&
          !j.pausedByUser &&
          (!j.payload.scheduledTime || j.payload.scheduledTime <= now)
      )
      .sort((a, b) => a.createdAt - b.createdAt);

    const availableSlots = this.maxConcurrent - activeCount;
    for (let i = 0; i < Math.min(availableSlots, nextQueued.length); i++) {
      this.executeJob(nextQueued[i]);
    }
  }

  private buildYtDlpDownloadArgs(job: InternalJob): string[] {
    const { payload, resolvedTargetPath, strategyIndex } = job;
    const extension = (payload.format || 'mp4').toLowerCase();
    const isAudioOnly = ['mp3', 'm4a', 'flac', 'wav'].includes(extension);

    const commonArgs = buildCommonYtDlpArgs({
      url: payload.url,
      strategyIndex,
      cookiesFromBrowser: payload.cookiesFromBrowser,
    });

    const args: string[] = [...commonArgs];

    // Turbo Multi-Thread fragment downloader (aTube Catcher / IDM style)
    const threads = Math.max(1, Math.min(16, payload.concurrentFragments || 8));
    args.push('-N', String(threads));
    args.push('--http-chunk-size', '10M');
    args.push('--buffer-size', '16K');
    args.push('--continue');
    args.push('--no-playlist');

    // Structured progress template for exact real-time telemetry
    args.push(
      '--newline',
      '--progress',
      '--progress-template',
      'download:RSPROG:%(progress.downloaded_bytes)s|%(progress.total_bytes)s|%(progress.total_bytes_estimate)s|%(progress.speed)s|%(progress.eta)s|%(progress._percent_str)s'
    );

    if (isAudioOnly) {
      args.push('-f', 'bestaudio/best');
      args.push('-x', '--audio-format', extension);
      const qv = (payload.qualityValue || '').toLowerCase();
      if (extension === 'mp3') {
        args.push('--audio-quality', qv.includes('192') ? '192K' : qv.includes('128') ? '128K' : '320K');
      } else {
        args.push('--audio-quality', '0');
      }
    } else {
      let requestedFmt = (payload.formatId || 'bestvideo+bestaudio/best').replace(/__mkv$/, '');
      if (!requestedFmt.includes('+') && requestedFmt !== 'best') {
        requestedFmt = `${requestedFmt}+bestaudio/best`;
      }
      if (extension === 'mp4' && payload.mp4Compatibility !== false && !requestedFmt.includes('ext=mp4')) {
        // Prefer H.264 + AAC when matching height is passed, fallback cleanly
        const heightMatch = (payload.qualityValue || '').match(/(\d+)/);
        const maxH = heightMatch ? heightMatch[1] : null;
        if (maxH && requestedFmt.startsWith('bestvideo[height<=')) {
          requestedFmt = `bestvideo[height<=${maxH}][vcodec^=avc1]+bestaudio[acodec^=mp4a]/bestvideo[height<=${maxH}]+bestaudio/best[height<=${maxH}]`;
        }
      }

      args.push('-f', requestedFmt);
      args.push('--merge-output-format', extension);

      if (extension === 'mp4' && payload.mp4Compatibility !== false) {
        // Guarantee universal AAC audio when merging non-AAC streams (e.g. 4K VP9 + Opus -> MP4)
        args.push('--postprocessor-args', 'Merger+ffmpeg:-c:v copy -c:a aac -b:a 192k');
      }
    }

    // 4K Video Downloader Plus signature options: Thumbnail, Metadata & Subtitles
    if (payload.embedThumbnail !== false && !payload.trimmedRange) {
      args.push('--embed-thumbnail');
    }
    args.push('--embed-metadata');

    if (!isAudioOnly && payload.downloadSubtitles) {
      args.push('--write-subs', '--write-auto-subs', '--sub-langs', 'es.*,en.*', '--embed-subs');
    }

    if (payload.speedLimitKbps && Number(payload.speedLimitKbps) > 0) {
      args.push('--rate-limit', `${payload.speedLimitKbps}k`);
    }

    const ext = path.extname(resolvedTargetPath);
    const baseWithoutExt = ext ? resolvedTargetPath.slice(0, -ext.length) : resolvedTargetPath;
    args.push('-o', `${baseWithoutExt}.%(ext)s`, payload.url);
    return args;
  }

  private async runFfmpegPostProcessing(job: InternalJob): Promise<void> {
    const { payload, resolvedTargetPath } = job;
    const needsTrim = Boolean(payload.trimmedRange && (payload.trimmedRange.start || payload.trimmedRange.end));
    const needsReframe = Boolean(payload.reframingOutput && payload.reframingOutput !== 'none');
    const needsID3 = Boolean(payload.customID3 && (payload.customID3.title || payload.customID3.artist));
    const needsTone = Boolean(payload.isToneCreator);

    if (!needsTrim && !needsReframe && !needsID3 && !needsTone) {
      return;
    }

    if (!fs.existsSync(resolvedTargetPath)) return;

    job.status = 'processing';
    job.phaseMessage = 'Procesando FFmpeg (Recorte / 9:16 / Etiquetas)...';
    job.progress = 96;
    this.emitUpdate(job);

    const ffmpeg = getFfmpegPath();
    const ext = path.extname(resolvedTargetPath);
    const processedTemp = resolvedTargetPath.replace(ext, `.proc${ext}`);

    const ffArgs: string[] = ['-y'];

    if (needsTrim && payload.trimmedRange) {
      if (payload.trimmedRange.start && payload.trimmedRange.start !== '00:00') {
        ffArgs.push('-ss', payload.trimmedRange.start);
      }
      if (payload.trimmedRange.end) {
        ffArgs.push('-to', payload.trimmedRange.end);
      }
    }

    ffArgs.push('-i', resolvedTargetPath);

    const isAudio = ['.mp3', '.m4a', '.flac', '.wav'].includes(ext.toLowerCase());

    if (!isAudio && needsReframe) {
      if (payload.reframingOutput === '916_crop') {
        ffArgs.push('-vf', 'crop=ih*9/16:ih,scale=1080:1920:flags=lanczos');
      } else if (payload.reframingOutput === '916_letterbox') {
        ffArgs.push(
          '-vf',
          'split[original][copy];[copy]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=20:5[blurred];[original]scale=1080:1920:force_original_aspect_ratio=decrease[fg];[blurred][fg]overlay=(W-w)/2:(H-h)/2'
        );
      }
      ffArgs.push('-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-c:a', 'aac', '-b:a', '192k');
    } else if (needsTone) {
      ffArgs.push('-t', '38', '-af', 'loudnorm,afade=t=out:st=35:d=3');
    } else if (needsTrim) {
      // Re-encode cleanly for frame-accurate trimming without audio desync
      if (isAudio) {
        ffArgs.push('-c:a', ext.toLowerCase() === '.mp3' ? 'libmp3lame' : 'aac', '-b:a', '320k');
      } else {
        ffArgs.push('-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-c:a', 'aac', '-b:a', '192k');
      }
    } else {
      // Metadata-only injection: lossless stream copy!
      ffArgs.push('-c', 'copy');
    }

    if (needsID3 && payload.customID3) {
      if (payload.customID3.title) ffArgs.push('-metadata', `title=${payload.customID3.title}`);
      if (payload.customID3.artist) ffArgs.push('-metadata', `artist=${payload.customID3.artist}`);
      if (payload.customID3.album) ffArgs.push('-metadata', `album=${payload.customID3.album}`);
    }

    ffArgs.push(processedTemp);

    await new Promise<void>((resolve, reject) => {
      const proc = spawn(ffmpeg, ffArgs);
      let errBuf = '';
      proc.stderr.on('data', (d) => {
        errBuf += d.toString().slice(-300);
      });
      proc.on('close', (code) => {
        if (code === 0 && fs.existsSync(processedTemp)) {
          try {
            fs.unlinkSync(resolvedTargetPath);
            fs.renameSync(processedTemp, resolvedTargetPath);
            resolve();
          } catch (e) {
            reject(e);
          }
        } else {
          try {
            if (fs.existsSync(processedTemp)) fs.unlinkSync(processedTemp);
          } catch (_) {}
          reject(new Error(`FFmpeg post-process exited with code ${code}: ${errBuf}`));
        }
      });
    });
  }

  private resolveActualOutput(expectedPath: string): string | null {
    if (fs.existsSync(expectedPath)) return expectedPath;
    const ext = path.extname(expectedPath);
    const base = ext ? expectedPath.slice(0, -ext.length) : expectedPath;
    for (const altExt of ['.mp4', '.mkv', '.webm', '.mp3', '.m4a', '.flac', '.wav']) {
      if (fs.existsSync(`${base}${altExt}`)) {
        return `${base}${altExt}`;
      }
    }
    return null;
  }

  private executeJob(job: InternalJob) {
    const ytdlp = getYtDlpPath();
    const args = this.buildYtDlpDownloadArgs(job);

    job.status = 'downloading';
    job.phaseMessage = `Conectando (${Math.min(16, job.payload.concurrentFragments || 8)} hilos Turbo)...`;
    job.errorMessage = undefined;
    this.emitUpdate(job);

    const proc = spawn(ytdlp, args);
    job.process = proc;

    let stderrTail = '';

    const handleLine = (line: string) => {
      if (!line) return;
      if (line.includes('RSPROG:')) {
        const raw = line.split('RSPROG:')[1]?.trim();
        if (!raw) return;
        const [dlStr, totStr, estStr, spdStr, etaStr, pctStr] = raw.split('|');
        const dl = Number(dlStr);
        const tot = Number(totStr) || Number(estStr) || job.totalBytes;
        const spdBytes = Number(spdStr) || 0;
        const eta = Number(etaStr) || 0;
        const pctNum = parseFloat((pctStr || '').replace('%', '').trim());

        if (!isNaN(dl)) job.downloadedBytes = dl;
        if (tot > 0) job.totalBytes = tot;
        if (!isNaN(pctNum)) {
          // Cap download phase at 93% so merging/FFmpeg has visual headroom
          job.progress = Math.min(93, Math.max(job.progress, pctNum * 0.93));
        }
        job.currentSpeedMbps = spdBytes > 0 ? spdBytes / (1024 * 1024) : 0;
        job.etaSeconds = !isNaN(eta) ? Math.ceil(eta) : 0;
        job.status = 'downloading';
        job.phaseMessage = 'Descargando fragmentos...';
        this.emitUpdate(job);
      } else if (line.includes('[Merger]') || line.includes('Merging formats')) {
        job.status = 'merging';
        job.progress = Math.max(job.progress, 94);
        job.currentSpeedMbps = 0;
        job.phaseMessage = 'Fusionando video + audio con FFmpeg...';
        this.emitUpdate(job);
      } else if (line.includes('[ExtractAudio]') || line.includes('[VideoRemuxer]')) {
        job.status = 'merging';
        job.progress = Math.max(job.progress, 95);
        job.currentSpeedMbps = 0;
        job.phaseMessage = 'Optimizando contenedor y pista de audio...';
        this.emitUpdate(job);
      }
    };

    let stdoutBuffer = '';
    proc.stdout.on('data', (chunk) => {
      stdoutBuffer += chunk.toString();
      const lines = stdoutBuffer.split(/\r?\n/);
      stdoutBuffer = lines.pop() || '';
      lines.forEach(handleLine);
    });

    proc.stderr.on('data', (chunk) => {
      const text = chunk.toString();
      stderrTail = (stderrTail + text).slice(-1200);
      text.split(/\r?\n/).forEach(handleLine);
    });

    proc.on('close', async (code) => {
      job.process = undefined;

      if (job.cancelledByUser || job.pausedByUser) {
        this.processQueue();
        return;
      }

      const actualOutput = code === 0 ? this.resolveActualOutput(job.resolvedTargetPath) : null;
      if (code === 0 && actualOutput) {
        job.resolvedTargetPath = actualOutput;
        try {
          await this.runFfmpegPostProcessing(job);
          const stat = fs.statSync(job.resolvedTargetPath);
          job.status = 'completed';
          job.progress = 100;
          job.downloadedBytes = stat.size;
          job.totalBytes = stat.size;
          job.currentSpeedMbps = 0;
          job.etaSeconds = 0;
          job.outputPath = job.resolvedTargetPath;
          job.readyForBrowserDownload = !job.isDirectLocalSave;
          job.completedAt = Date.now();
          job.phaseMessage = job.isDirectLocalSave
            ? `Guardado en ${job.resolvedTargetPath}`
            : 'Listo para guardar en tu navegador';
          this.emitUpdate(job);
        } catch (postErr: any) {
          job.status = 'failed';
          job.currentSpeedMbps = 0;
          job.errorMessage = postErr.message || 'Error en post-procesamiento FFmpeg.';
          job.phaseMessage = 'Error de procesamiento';
          this.emitUpdate(job);
        }
      } else {
        // Automatic client cascade retry on first failure if YouTube bot/403/format error!
        const isRetryable =
          stderrTail.includes('403') ||
          stderrTail.includes('Requested format is not available') ||
          stderrTail.includes('Sign in to confirm');

        if (isRetryable && job.strategyIndex < 2 && !stderrTail.includes('cookies')) {
          job.strategyIndex += 1;
          job.phaseMessage = 'Cambiando estrategia de extracción...';
          this.emitUpdate(job);
          this.executeJob(job);
          return;
        }

        cleanupFiles([job.resolvedTargetPath]);
        job.status = 'failed';
        job.currentSpeedMbps = 0;
        job.etaSeconds = 0;

        if (stderrTail.includes('Sign in to confirm') || stderrTail.includes('not a bot')) {
          job.errorMessage =
            'YouTube solicitó verificación anti-bot. Activa "Cookies del Navegador" o sube cookies.txt en Ajustes.';
        } else if (stderrTail.includes('ffmpeg')) {
          job.errorMessage = 'FFmpeg es necesario para fusionar esta resolución. Verifica la carpeta /bin.';
        } else {
          const cleanErr =
            stderrTail
              .split('\n')
              .reverse()
              .find((l) => l.includes('ERROR:')) || 'Error en descarga. Pulsa Reintentar.';
          job.errorMessage = cleanErr.replace(/^ERROR:\s*/, '').substring(0, 160);
        }
        job.phaseMessage = 'Descarga fallida';
        this.emitUpdate(job);
      }

      this.processQueue();
    });
  }
}

export const downloadJobManager = new DownloadJobManager();
