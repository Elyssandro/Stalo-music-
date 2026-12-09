import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type {
  ActiveDownload,
  DownloadHistoryEntry,
  MediaFilter,
  MediaFormat,
  MediaItem,
  PageId,
  Playlist,
  ProviderInfo,
  SearchHistoryEntry,
  UserPreferences,
} from '../shared/types.ts';
import { MediaPlayerBar } from './components/MediaPlayerBar.tsx';
import { DesktopSidebar, MobileNavigation } from './components/Navigation.tsx';
import { PlaylistPickerModal } from './components/PlaylistPickerModal.tsx';
import { DownloadsPage } from './pages/DownloadsPage.tsx';
import { HistoryPage } from './pages/HistoryPage.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { PlaylistsPage } from './pages/PlaylistsPage.tsx';
import { SearchPage } from './pages/SearchPage.tsx';
import { SettingsPage } from './pages/SettingsPage.tsx';
import { fetchProviders } from './services/api.ts';
import { executeAuthorizedDownload, openExternalSourceDownload } from './services/downloadManager.ts';
import {
  addDownloadHistory,
  addSearchHistory,
  clearDownloadHistory,
  clearSearchHistory,
  createPlaylistRecord,
  loadDownloadHistory,
  loadPlaylists,
  loadPreferences,
  loadSearchHistory,
  removeDownloadHistoryEntry,
  savePlaylists,
  savePreferences,
  toggleItemInPlaylistList,
} from './services/storage.ts';

export default function App() {
  const [activePage, setActivePage] = useState<PageId>('home');
  const [providers, setProviders] = useState<ProviderInfo[]>([]);
  const [preferences, setPreferences] = useState<UserPreferences>(() => loadPreferences());
  const [downloadHistory, setDownloadHistory] = useState<DownloadHistoryEntry[]>(() =>
    loadDownloadHistory()
  );
  const [searchHistory, setSearchHistory] = useState<SearchHistoryEntry[]>(() =>
    loadSearchHistory()
  );
  const [playlists, setPlaylists] = useState<Playlist[]>(() => loadPlaylists());
  const [activeDownloads, setActiveDownloads] = useState<ActiveDownload[]>([]);

  // Cross-page navigation payloads
  const [searchInitialQuery, setSearchInitialQuery] = useState('');
  const [searchInitialFilter, setSearchInitialFilter] = useState<MediaFilter>(
    preferences.defaultMediaFilter
  );
  const [linkInitialUrl, setLinkInitialUrl] = useState('');

  // Media player & queue state
  const [currentMedia, setCurrentMedia] = useState<MediaItem | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playQueue, setPlayQueue] = useState<MediaItem[]>([]);

  // Playlist picker modal state
  const [playlistModalItem, setPlaylistModalItem] = useState<MediaItem | null>(null);

  // Subtle toast notification for download/playlist actions
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    fetchProviders()
      .then((list) => setProviders(list))
      .catch(() => {
        // Keep empty list gracefully if offline
      });
  }, []);

  const savedItemIds = useMemo(() => {
    const set = new Set<string>();
    for (const pl of playlists) {
      for (const item of pl.items) {
        set.add(item.id);
      }
    }
    return set;
  }, [playlists]);

  const inProgressDownloadsCount = useMemo(
    () =>
      activeDownloads.filter((dl) => dl.status === 'verifying' || dl.status === 'downloading')
        .length,
    [activeDownloads]
  );

  const handleUpdatePreferences = useCallback((next: UserPreferences) => {
    setPreferences(next);
    savePreferences(next);
  }, []);

  const handleRecordSearch = useCallback(
    (query: string, type: MediaFilter) => {
      if (!preferences.saveSearchHistory) return;
      const entry: SearchHistoryEntry = {
        id: `sq-${Date.now()}`,
        query,
        type,
        searchedAt: new Date().toISOString(),
      };
      setSearchHistory(addSearchHistory(entry));
    },
    [preferences.saveSearchHistory]
  );

  const handlePlayItem = useCallback(
    (item: MediaItem) => {
      if (currentMedia?.id === item.id && item.type === 'audio' && item.previewUrl) {
        setIsPlaying((prev) => !prev);
        return;
      }
      setPlayQueue([item]);
      setCurrentMedia(item);
      setIsPlaying(true);
    },
    [currentMedia]
  );

  const handlePlayFromPlaylist = useCallback(
    (item: MediaItem, queue: MediaItem[]) => {
      if (currentMedia?.id === item.id && item.type === 'audio' && item.previewUrl) {
        setIsPlaying((prev) => !prev);
        return;
      }
      setPlayQueue(queue);
      setCurrentMedia(item);
      setIsPlaying(true);
    },
    [currentMedia]
  );

  const currentQueueIndex = useMemo(() => {
    if (!currentMedia) return -1;
    return playQueue.findIndex((item) => item.id === currentMedia.id);
  }, [currentMedia, playQueue]);

  const handlePrevTrack = useCallback(() => {
    if (currentQueueIndex > 0) {
      setCurrentMedia(playQueue[currentQueueIndex - 1]);
      setIsPlaying(true);
    }
  }, [currentQueueIndex, playQueue]);

  const handleNextTrack = useCallback(() => {
    if (currentQueueIndex >= 0 && currentQueueIndex < playQueue.length - 1) {
      setCurrentMedia(playQueue[currentQueueIndex + 1]);
      setIsPlaying(true);
    }
  }, [currentQueueIndex, playQueue]);

  const handleOpenExternalSource = useCallback((dl: ActiveDownload) => {
    openExternalSourceDownload(dl, {
      onUpdate: (updated) => {
        setActiveDownloads((prev) =>
          prev.map((entry) => (entry.id === updated.id ? updated : entry))
        );
      },
    });
    showToast('Arquivo aberto na fonte');
  }, [showToast]);

  const handleDownloadFormat = useCallback(
    (item: MediaItem, format: MediaFormat) => {
      showToast(`Verificando arquivo oficial: ${format.fileName}`);
      executeAuthorizedDownload(
        {
          title: item.title,
          artist: item.artist,
          provider: item.provider,
          providerLabel: item.providerLabel,
          type: item.type,
          sourceUrl: item.sourceUrl,
          licenseName: item.licenseName,
          format,
        },
        {
          onUpdate: (dl) => {
            setActiveDownloads((prev) => {
              const exists = prev.some((entry) => entry.id === dl.id);
              return exists
                ? prev.map((entry) => (entry.id === dl.id ? dl : entry))
                : [dl, ...prev];
            });
            if (dl.status === 'error') {
              showToast(dl.message || 'Não foi possível concluir o download.');
            } else if (dl.status === 'completed') {
              showToast('Arquivo entregue ao navegador.');
            } else if (dl.status === 'needs_external_open') {
              showToast('CORS bloqueado ou arquivo grande. Toque em "Abrir arquivo na fonte oficial".');
            }
          },
          onCompleteHistory: (entry) => {
            setDownloadHistory(addDownloadHistory(entry));
          },
        }
      );
    },
    [showToast]
  );

  const handleRetryDownload = useCallback(
    (dl: ActiveDownload) => {
      const ext = dl.fileName.split('.').pop()?.toLowerCase() || (dl.type === 'video' ? 'mp4' : 'mp3');
      executeAuthorizedDownload(
        {
          title: dl.title,
          artist: dl.artist,
          provider: dl.provider,
          providerLabel: dl.providerLabel,
          type: dl.type,
          sourceUrl: dl.sourceUrl,
          format: {
            id: `retry-${dl.id}`,
            label: dl.formatLabel,
            extension: ext,
            mimeType: dl.type === 'video' ? 'video/mp4' : 'audio/mpeg',
            url: dl.url,
            fileName: dl.fileName,
            sizeBytes: dl.totalBytes,
          },
        },
        {
          onUpdate: (updated) => {
            setActiveDownloads((prev) => {
              const exists = prev.some((entry) => entry.id === updated.id);
              return exists
                ? prev.map((entry) => (entry.id === updated.id ? updated : entry))
                : [updated, ...prev];
            });
          },
          onCompleteHistory: (entry) => {
            setDownloadHistory(addDownloadHistory(entry));
          },
        }
      );
    },
    []
  );

  // Playlist CRUD handlers
  const handleCreatePlaylist = useCallback(
    (name: string, description?: string): Playlist => {
      const created = createPlaylistRecord(name, description);
      setPlaylists((prev) => {
        const next = [created, ...prev];
        savePlaylists(next);
        return next;
      });
      showToast(`Playlist "${created.name}" criada.`);
      return created;
    },
    [showToast]
  );

  const handleUpdatePlaylist = useCallback((id: string, name: string, description?: string) => {
    setPlaylists((prev) => {
      const next = prev.map((pl) =>
        pl.id === id
          ? {
              ...pl,
              name,
              description: description || undefined,
              updatedAt: new Date().toISOString(),
            }
          : pl
      );
      savePlaylists(next);
      return next;
    });
  }, []);

  const handleDeletePlaylist = useCallback(
    (id: string) => {
      setPlaylists((prev) => {
        const next = prev.filter((pl) => pl.id !== id);
        savePlaylists(next);
        return next;
      });
      showToast('Playlist removida.');
    },
    [showToast]
  );

  const handleToggleItemInPlaylist = useCallback(
    (playlistId: string, item: MediaItem) => {
      setPlaylists((prev) => {
        const target = prev.find((p) => p.id === playlistId);
        const alreadyIn = target?.items.some((t) => t.id === item.id);
        const next = toggleItemInPlaylistList(prev, playlistId, item);
        if (target) {
          showToast(
            alreadyIn
              ? `Removido de "${target.name}".`
              : `Adicionado à playlist "${target.name}".`
          );
        }
        return next;
      });
    },
    [showToast]
  );

  const handleCreatePlaylistAndAddItem = useCallback(
    (name: string, description: string, item: MediaItem) => {
      const created = createPlaylistRecord(name, description);
      created.items = [item];
      setPlaylists((prev) => {
        const next = [created, ...prev];
        savePlaylists(next);
        return next;
      });
      showToast(`Playlist "${created.name}" criada com "${item.title}".`);
    },
    [showToast]
  );

  const handleRemoveTrackFromPlaylist = useCallback((playlistId: string, itemId: string) => {
    setPlaylists((prev) => {
      const next = prev.map((pl) =>
        pl.id === playlistId
          ? {
              ...pl,
              items: pl.items.filter((t) => t.id !== itemId),
              updatedAt: new Date().toISOString(),
            }
          : pl
      );
      savePlaylists(next);
      return next;
    });
  }, []);

  const handleMoveTrackInPlaylist = useCallback(
    (playlistId: string, index: number, direction: 'up' | 'down') => {
      setPlaylists((prev) => {
        const next = prev.map((pl) => {
          if (pl.id !== playlistId) return pl;
          const targetIdx = direction === 'up' ? index - 1 : index + 1;
          if (targetIdx < 0 || targetIdx >= pl.items.length) return pl;
          const updatedItems = [...pl.items];
          const [moved] = updatedItems.splice(index, 1);
          updatedItems.splice(targetIdx, 0, moved);
          return {
            ...pl,
            items: updatedItems,
            updatedAt: new Date().toISOString(),
          };
        });
        savePlaylists(next);
        return next;
      });
    },
    []
  );

  const hasDockedAudioPlayer = Boolean(
    currentMedia && currentMedia.type === 'audio' && currentMedia.previewUrl
  );

  return (
    <div className="min-h-screen bg-[#0a0d16] text-slate-100">
      <DesktopSidebar
        activePage={activePage}
        onNavigate={setActivePage}
        activeDownloadsCount={inProgressDownloadsCount}
        playlistsCount={playlists.length}
      />

      <MobileNavigation
        activePage={activePage}
        onNavigate={setActivePage}
        activeDownloadsCount={inProgressDownloadsCount}
        playlistsCount={playlists.length}
      />

      {/* Main content area */}
      <main
        className={`md:pl-64 ${
          hasDockedAudioPlayer ? 'pb-40 md:pb-24' : 'pb-24 md:pb-12'
        }`}
      >
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-8 sm:py-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={activePage}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            >
              {activePage === 'home' && (
                <HomePage
                  providers={providers}
                  playingItemId={currentMedia?.id ?? null}
                  isPlaying={isPlaying}
                  savedItemIds={savedItemIds}
                  onPlayItem={handlePlayItem}
                  onDownloadFormat={handleDownloadFormat}
                  onAddToPlaylist={setPlaylistModalItem}
                  onQuickSearch={(q, type) => {
                    setSearchInitialQuery(q);
                    setSearchInitialFilter(type);
                    setActivePage('search');
                  }}
                  onOpenLinkAnalyzer={(url) => {
                    if (url) setLinkInitialUrl(url);
                    setActivePage('downloads');
                  }}
                  onOpenSettings={() => setActivePage('settings')}
                />
              )}

              {activePage === 'search' && (
                <SearchPage
                  providers={providers}
                  initialQuery={searchInitialQuery}
                  initialFilter={searchInitialFilter}
                  defaultProviders={preferences.enabledProviders}
                  resultsPerProvider={preferences.resultsPerProvider}
                  searchHistory={searchHistory}
                  playingItemId={currentMedia?.id ?? null}
                  isPlaying={isPlaying}
                  savedItemIds={savedItemIds}
                  onPlayItem={handlePlayItem}
                  onDownloadFormat={handleDownloadFormat}
                  onAddToPlaylist={setPlaylistModalItem}
                  onRecordSearch={handleRecordSearch}
                />
              )}

              {activePage === 'playlists' && (
                <PlaylistsPage
                  playlists={playlists}
                  playingItemId={currentMedia?.id ?? null}
                  isPlaying={isPlaying}
                  onCreatePlaylist={handleCreatePlaylist}
                  onUpdatePlaylist={handleUpdatePlaylist}
                  onDeletePlaylist={handleDeletePlaylist}
                  onRemoveTrack={handleRemoveTrackFromPlaylist}
                  onMoveTrack={handleMoveTrackInPlaylist}
                  onPlayFromPlaylist={handlePlayFromPlaylist}
                  onDownloadFormat={handleDownloadFormat}
                  onGoToSearch={() => setActivePage('search')}
                />
              )}

              {activePage === 'downloads' && (
                <DownloadsPage
                  initialLinkUrl={linkInitialUrl}
                  activeDownloads={activeDownloads}
                  onPlayItem={handlePlayItem}
                  onDownloadFormat={handleDownloadFormat}
                  onAddToPlaylist={setPlaylistModalItem}
                  onRetryDownload={handleRetryDownload}
                  onOpenExternalSource={handleOpenExternalSource}
                />
              )}

              {activePage === 'history' && (
                <HistoryPage
                  downloadHistory={downloadHistory}
                  searchHistory={searchHistory}
                  onRemoveDownloadEntry={(id) =>
                    setDownloadHistory(removeDownloadHistoryEntry(id))
                  }
                  onClearDownloadHistory={() => setDownloadHistory(clearDownloadHistory())}
                  onClearSearchHistory={() => setSearchHistory(clearSearchHistory())}
                  onRunSearchFromHistory={(q, type) => {
                    setSearchInitialQuery(q);
                    setSearchInitialFilter(type);
                    setActivePage('search');
                  }}
                />
              )}

              {activePage === 'settings' && (
                <SettingsPage
                  preferences={preferences}
                  providers={providers}
                  onChangePreferences={handleUpdatePreferences}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      {/* Persistent audio bar / official video & embed modal */}
      <MediaPlayerBar
        item={currentMedia}
        autoplay={preferences.autoplayPreview}
        isPlaying={isPlaying}
        hasPrev={currentQueueIndex > 0}
        hasNext={currentQueueIndex >= 0 && currentQueueIndex < playQueue.length - 1}
        onPrev={handlePrevTrack}
        onNext={handleNextTrack}
        onPlayingChange={setIsPlaying}
        onClose={() => {
          setCurrentMedia(null);
          setIsPlaying(false);
        }}
        onDownloadFormat={handleDownloadFormat}
        onAddToPlaylist={setPlaylistModalItem}
      />

      {/* Playlist picker modal */}
      <PlaylistPickerModal
        item={playlistModalItem}
        playlists={playlists}
        onClose={() => setPlaylistModalItem(null)}
        onToggleItem={handleToggleItemInPlaylist}
        onCreateAndAdd={handleCreatePlaylistAndAddItem}
      />

      {/* Subtle status toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.16 }}
            role="status"
            aria-live="polite"
            className={`fixed right-4 z-50 max-w-sm rounded-xl border border-slate-700/80 bg-[#151c2f] px-4 py-3 text-xs font-medium text-slate-100 shadow-xl ${
              hasDockedAudioPlayer ? 'bottom-36 md:bottom-20' : 'bottom-20 md:bottom-6'
            }`}
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
