export type MediaType = 'audio' | 'video';

export type MediaFilter = 'all' | 'audio' | 'video';

export type ProviderId =
  | 'internet_archive'
  | 'jamendo'
  | 'pexels'
  | 'pixabay'
  | 'soundcloud'
  | 'youtube'
  | 'spotify';

export type PageId = 'home' | 'search' | 'playlists' | 'downloads' | 'history' | 'settings';

export interface Playlist {
  id: string;
  name: string;
  description?: string;
  items: MediaItem[];
  createdAt: string;
  updatedAt: string;
}

export interface MediaFormat {
  id: string;
  label: string;
  extension: string;
  mimeType: string;
  url: string;
  fileName: string;
  sizeBytes?: number;
  quality?: string;
  width?: number;
  height?: number;
  bitrate?: string;
}

export interface MediaItem {
  id: string;
  provider: ProviderId;
  providerLabel: string;
  type: MediaType;
  title: string;
  artist: string;
  description?: string;
  thumbnailUrl?: string;
  durationSeconds?: number;
  sourceUrl: string;
  publishedAt?: string;
  licenseName?: string;
  licenseUrl?: string;
  /** Direct HTML5 audio/video stream URL when officially available */
  previewUrl?: string;
  /** Official iframe embed URL (YouTube, Spotify, SoundCloud) */
  embedUrl?: string;
  /** Strictly true ONLY when at least one official, authorized direct download format exists */
  downloadable: boolean;
  /** Human-readable explanation when download is unavailable or restricted by license/platform */
  downloadPolicyNote?: string;
  /** Actual formats provided by the source — never fabricated or simulated */
  formats: MediaFormat[];
}

export interface ProviderNotice {
  provider: ProviderId;
  providerLabel: string;
  status: 'ok' | 'unconfigured' | 'error' | 'unsupported_type';
  resultCount: number;
  message?: string;
}

export interface SearchResponse {
  query: string;
  type: MediaFilter;
  items: MediaItem[];
  providers: ProviderNotice[];
  searchedAt: string;
}

export interface DiscoverResponse {
  type: MediaFilter;
  items: MediaItem[];
  providers: ProviderNotice[];
  fetchedAt: string;
}

export interface ProviderInfo {
  id: ProviderId;
  name: string;
  mediaTypes: MediaType[];
  supportsOfficialDownload: boolean;
  requiresApiKey: boolean;
  configured: boolean;
  envVars: string[];
  description: string;
  docsUrl: string;
  policySummary: string;
}

export interface LinkAnalysisResult {
  valid: boolean;
  normalizedUrl?: string;
  platform: ProviderId | 'direct_media' | 'unknown';
  platformLabel: string;
  contentType: MediaType | 'unknown';
  title?: string;
  artist?: string;
  thumbnailUrl?: string;
  durationSeconds?: number;
  licenseName?: string;
  licenseUrl?: string;
  sourceUrl?: string;
  previewUrl?: string;
  embedUrl?: string;
  downloadable: boolean;
  formats: MediaFormat[];
  statusMessage: string;
  errorCode?:
    | 'INVALID_URL'
    | 'BLOCKED_HOST'
    | 'UNSUPPORTED_PLATFORM'
    | 'NOT_FOUND'
    | 'PROVIDER_UNCONFIGURED'
    | 'PROTECTED_CONTENT'
    | 'NETWORK_ERROR';
}

export interface DownloadVerificationResult {
  available: boolean;
  url?: string;
  fileName: string;
  contentType?: string;
  contentLength?: number;
  acceptRanges?: boolean;
  error?: string;
}

export interface ActiveDownload {
  id: string;
  title: string;
  artist: string;
  provider: ProviderId | 'direct_media';
  providerLabel: string;
  type: MediaType;
  formatLabel: string;
  fileName: string;
  url: string;
  sourceUrl: string;
  status: 'verifying' | 'downloading' | 'needs_external_open' | 'external_opened' | 'direct_opened' | 'completed' | 'error';
  progressPercent?: number;
  loadedBytes?: number;
  totalBytes?: number;
  message?: string;
  startedAt: string;
}

export interface DownloadHistoryEntry {
  id: string;
  title: string;
  artist: string;
  provider: ProviderId | 'direct_media';
  providerLabel: string;
  type: MediaType;
  formatLabel: string;
  fileName: string;
  sizeBytes?: number;
  licenseName?: string;
  sourceUrl: string;
  downloadedAt: string;
}

export interface SearchHistoryEntry {
  id: string;
  query: string;
  type: MediaFilter;
  searchedAt: string;
}

export interface UserPreferences {
  defaultMediaFilter: MediaFilter;
  enabledProviders: ProviderId[];
  resultsPerProvider: number;
  autoplayPreview: boolean;
  saveSearchHistory: boolean;
}
