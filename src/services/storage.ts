import type {
  DownloadHistoryEntry,
  MediaItem,
  Playlist,
  ProviderId,
  SearchHistoryEntry,
  UserPreferences,
} from '../../shared/types.ts';

const DOWNLOAD_HISTORY_KEY = 'stalo_music_download_history_v1';
const SEARCH_HISTORY_KEY = 'stalo_music_search_history_v1';
const PREFERENCES_KEY = 'stalo_music_preferences_v1';
const PLAYLISTS_KEY = 'stalo_music_playlists_v1';

const ALL_PROVIDERS: ProviderId[] = [
  'internet_archive',
  'jamendo',
  'pexels',
  'pixabay',
  'soundcloud',
  'youtube',
  'spotify',
];

export const DEFAULT_PREFERENCES: UserPreferences = {
  defaultMediaFilter: 'all',
  enabledProviders: [...ALL_PROVIDERS],
  resultsPerProvider: 6,
  autoplayPreview: true,
  saveSearchHistory: true,
};

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadPreferences(): UserPreferences {
  const saved = safeReadJson<Partial<UserPreferences>>(PREFERENCES_KEY, {});
  const validProviders = Array.isArray(saved.enabledProviders)
    ? saved.enabledProviders.filter((id): id is ProviderId => ALL_PROVIDERS.includes(id as ProviderId))
    : DEFAULT_PREFERENCES.enabledProviders;

  return {
    defaultMediaFilter:
      saved.defaultMediaFilter === 'audio' || saved.defaultMediaFilter === 'video'
        ? saved.defaultMediaFilter
        : 'all',
    enabledProviders: validProviders.length > 0 ? validProviders : [...ALL_PROVIDERS],
    resultsPerProvider:
      typeof saved.resultsPerProvider === 'number' &&
      saved.resultsPerProvider >= 3 &&
      saved.resultsPerProvider <= 15
        ? saved.resultsPerProvider
        : 6,
    autoplayPreview: typeof saved.autoplayPreview === 'boolean' ? saved.autoplayPreview : true,
    saveSearchHistory: typeof saved.saveSearchHistory === 'boolean' ? saved.saveSearchHistory : true,
  };
}

export function savePreferences(prefs: UserPreferences): void {
  safeWriteJson(PREFERENCES_KEY, prefs);
}

export function loadDownloadHistory(): DownloadHistoryEntry[] {
  const list = safeReadJson<DownloadHistoryEntry[]>(DOWNLOAD_HISTORY_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function addDownloadHistory(entry: DownloadHistoryEntry): DownloadHistoryEntry[] {
  const current = loadDownloadHistory();
  const next = [entry, ...current].slice(0, 100);
  safeWriteJson(DOWNLOAD_HISTORY_KEY, next);
  return next;
}

export function removeDownloadHistoryEntry(id: string): DownloadHistoryEntry[] {
  const next = loadDownloadHistory().filter((item) => item.id !== id);
  safeWriteJson(DOWNLOAD_HISTORY_KEY, next);
  return next;
}

export function clearDownloadHistory(): DownloadHistoryEntry[] {
  safeWriteJson(DOWNLOAD_HISTORY_KEY, []);
  return [];
}

export function loadSearchHistory(): SearchHistoryEntry[] {
  const list = safeReadJson<SearchHistoryEntry[]>(SEARCH_HISTORY_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function addSearchHistory(entry: SearchHistoryEntry): SearchHistoryEntry[] {
  const current = loadSearchHistory().filter(
    (item) => !(item.query.toLowerCase() === entry.query.toLowerCase() && item.type === entry.type)
  );
  const next = [entry, ...current].slice(0, 30);
  safeWriteJson(SEARCH_HISTORY_KEY, next);
  return next;
}

export function clearSearchHistory(): SearchHistoryEntry[] {
  safeWriteJson(SEARCH_HISTORY_KEY, []);
  return [];
}

export function loadPlaylists(): Playlist[] {
  const list = safeReadJson<Playlist[]>(PLAYLISTS_KEY, []);
  if (!Array.isArray(list)) return [];
  return list.filter(
    (p) =>
      typeof p?.id === 'string' &&
      typeof p?.name === 'string' &&
      Array.isArray(p?.items)
  );
}

export function savePlaylists(playlists: Playlist[]): void {
  safeWriteJson(PLAYLISTS_KEY, playlists);
}

export function createPlaylistRecord(name: string, description?: string): Playlist {
  const now = new Date().toISOString();
  return {
    id: `pl-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: name.trim().slice(0, 80),
    description: description?.trim().slice(0, 220) || undefined,
    items: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function toggleItemInPlaylistList(
  playlists: Playlist[],
  playlistId: string,
  item: MediaItem
): Playlist[] {
  const now = new Date().toISOString();
  const next = playlists.map((pl) => {
    if (pl.id !== playlistId) return pl;
    const exists = pl.items.some((existing) => existing.id === item.id);
    return {
      ...pl,
      items: exists
        ? pl.items.filter((existing) => existing.id !== item.id)
        : [...pl.items, item],
      updatedAt: now,
    };
  });
  savePlaylists(next);
  return next;
}
