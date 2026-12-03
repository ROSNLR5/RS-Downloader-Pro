/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type DownloadStatus =
  | 'queued'
  | 'analyzing'
  | 'downloading'
  | 'merging'
  | 'processing'
  | 'paused'
  | 'completed'
  | 'failed';

export type MediaSource =
  | 'youtube'
  | 'tiktok'
  | 'instagram'
  | 'twitter'
  | 'facebook'
  | 'twitch'
  | 'vimeo'
  | 'soundcloud'
  | 'generic';

export type BrowserCookieSource = 'none' | 'chrome' | 'edge' | 'firefox' | 'brave' | 'opera';

export interface PlaylistEntry {
  id: string;
  title: string;
  url: string;
  durationString: string;
  durationSeconds: number;
  thumbnailUrl: string;
  uploader?: string;
}

export interface VideoMetadata {
  id: string;
  url: string;
  title: string;
  author: string;
  thumbnailUrl: string;
  durationString: string;
  durationSeconds: number;
  source: MediaSource;
  viewsString?: string;
  formats: AvailableFormat[];
  requiresCookies?: boolean;
  cookieNotice?: string;
  subtitlesAvailable?: string[];
  isPlaylist?: boolean;
  playlistCount?: number;
  playlistTitle?: string;
  extractionStrategy?: string;
}

export interface AvailableFormat {
  id: string;
  format: 'mp4' | 'mkv' | 'webm' | 'mp3' | 'm4a' | 'flac' | 'wav';
  type: 'video' | 'audio';
  qualityLabel: string;
  qualityValue: string;
  estimatedSizeMb: number;
  hasAudio?: boolean;
  formatNote?: string;
  fps?: number;
  isRecommended?: boolean;
  resolutionHeight?: number;
  videoCodec?: string;
  audioCodec?: string;
}

export interface DependencyStatus {
  name: string;
  available: boolean;
  path: string;
  version: string | null;
  status: 'ok' | 'missing' | 'warning';
  message: string;
}

export interface SystemDiagnostics {
  ffmpeg: DependencyStatus;
  ytdlp: DependencyStatus;
  jsRuntime?: DependencyStatus;
  platform: string;
  arch: string;
  nodeVersion: string;
  isFfmpegMergingSupported: boolean;
  defaultDownloadDir?: string;
  checkedAt: number;
}

export interface DownloadTask {
  id: string;
  jobId?: string;
  metadata: VideoMetadata;
  selectedFormat: AvailableFormat;
  status: DownloadStatus;
  progress: number;
  downloadedBytes: number;
  totalBytes: number;
  currentSpeedMbps: number;
  etaSeconds: number;
  createdAt: number;
  completedAt?: number;
  phaseMessage?: string;
  errorMessage?: string;
  outputPath?: string;
  readyForBrowserDownload?: boolean;
  browserDownloadTriggered?: boolean;
  trimmedRange?: { start: string; end: string };
  reframingOutput?: 'none' | '916_crop' | '916_letterbox';
  customID3?: { title: string; artist: string; album: string };
  scheduledTime?: number;
  isPlaylistMerged?: boolean;
  totalMergedFiles?: number;
  isToneCreator?: boolean;
  downloadSubtitles?: boolean;
  embedThumbnail?: boolean;
  mp4Compatibility?: boolean;
}

export interface SmartModeSettings {
  isEnabled: boolean;
  format: 'mp4' | 'mkv' | 'mp3' | 'm4a' | 'flac' | 'wav';
  quality: 'best' | '1080p' | 'high' | 'medium' | 'low' | '320k' | '192k' | 'flac' | 'wav';
  destFolder: string;
  speedLimitKbps: number;
  concurrentFragments: number; // Turbo engine: 1, 4, 8, 16
  maxConcurrentDownloads: number; // Queue concurrency: 1, 2, 3, 4
  cookiesFromBrowser: BrowserCookieSource;
  embedThumbnail: boolean;
  downloadSubtitles: boolean;
  mp4Compatibility: boolean;
}

export interface SpeedLimit {
  id: string;
  label: string;
  valueKbps: number;
}
