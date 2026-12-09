import { useEffect, useState } from 'react';
import { AlertCircle, Clock, Filter, Info, Search } from 'lucide-react';
import type {
  MediaFilter,
  MediaFormat,
  MediaItem,
  ProviderId,
  ProviderInfo,
  ProviderNotice,
  SearchHistoryEntry,
} from '../../shared/types.ts';
import { MediaCard } from '../components/MediaCard.tsx';
import { searchMedia } from '../services/api.ts';

interface SearchPageProps {
  providers: ProviderInfo[];
  initialQuery: string;
  initialFilter: MediaFilter;
  defaultProviders: ProviderId[];
  resultsPerProvider: number;
  searchHistory: SearchHistoryEntry[];
  playingItemId: string | null;
  isPlaying: boolean;
  savedItemIds: Set<string>;
  onPlayItem: (item: MediaItem) => void;
  onDownloadFormat: (item: MediaItem, format: MediaFormat) => void;
  onAddToPlaylist: (item: MediaItem) => void;
  onRecordSearch: (query: string, type: MediaFilter) => void;
}

export function SearchPage({
  providers,
  initialQuery,
  initialFilter,
  defaultProviders,
  resultsPerProvider,
  searchHistory,
  playingItemId,
  isPlaying,
  savedItemIds,
  onPlayItem,
  onDownloadFormat,
  onAddToPlaylist,
  onRecordSearch,
}: SearchPageProps) {
  const [query, setQuery] = useState(initialQuery);
  const [mediaFilter, setMediaFilter] = useState<MediaFilter>(initialFilter);
  const [selectedSources, setSelectedSources] = useState<ProviderId[]>(defaultProviders);
  const [results, setResults] = useState<MediaItem[]>([]);
  const [notices, setNotices] = useState<ProviderNotice[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const runSearch = async (
    targetQuery: string,
    targetFilter: MediaFilter,
    targetSources: ProviderId[]
  ) => {
    const clean = targetQuery.trim();
    if (!clean) return;
    if (targetSources.length === 0) {
      setError('Selecione pelo menos uma fonte antes de pesquisar.');
      return;
    }

    setLoading(true);
    setError(null);
    setHasSearched(true);

    try {
      const data = await searchMedia({
        query: clean,
        type: targetFilter,
        sources: targetSources,
        limit: resultsPerProvider,
      });
      setResults(data.items);
      setNotices(data.providers);
      onRecordSearch(clean, targetFilter);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao executar a pesquisa.');
      setResults([]);
      setNotices([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialQuery.trim()) {
      setQuery(initialQuery);
      setMediaFilter(initialFilter);
      runSearch(initialQuery, initialFilter, selectedSources);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery]);

  const toggleSource = (id: ProviderId) => {
    setSelectedSources((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runSearch(query, mediaFilter, selectedSources);
  };

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold text-slate-50 sm:text-3xl">Pesquisar mídias</h1>
        <p className="text-sm text-slate-400">
          Busque por nome da música, artista, título de vídeo ou palavras-chave em múltiplas fontes
          simultaneamente.
        </p>
      </header>

      {/* Search Form & Filters */}
      <section className="space-y-5 rounded-2xl border border-slate-800/80 bg-[#121726] p-5 sm:p-6">
        <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ex.: jazz piano, synthwave, natureza 4k, Beethoven..."
              aria-label="Termo de busca"
              className="h-12 w-full rounded-xl border border-slate-700/80 bg-[#0b0f1b] pr-4 pl-11 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !query.trim()}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-violet-600 px-6 text-sm font-semibold whitespace-nowrap text-white transition-colors hover:bg-violet-500 disabled:opacity-50"
          >
            <Search className="h-4 w-4" />
            <span>{loading ? 'Buscando...' : 'Pesquisar'}</span>
          </button>
        </form>

        {/* Type Filter + Sources */}
        <div className="flex flex-col gap-5 border-t border-slate-800/70 pt-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-2">
            <span className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
              <Filter className="h-3.5 w-3.5 text-sky-400" />
              <span>Tipo de mídia</span>
            </span>
            <div
              role="group"
              aria-label="Filtrar por tipo de mídia"
              className="inline-flex rounded-xl border border-slate-800 bg-[#0b0f1b] p-1"
            >
              {(
                [
                  { id: 'all', label: 'Todos' },
                  { id: 'audio', label: 'Áudio' },
                  { id: 'video', label: 'Vídeo' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMediaFilter(tab.id)}
                  className={`min-h-[36px] rounded-lg px-4 text-xs font-medium whitespace-nowrap transition-colors ${
                    mediaFilter === tab.id
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 space-y-2 lg:max-w-2xl">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-300">Fontes selecionadas</span>
              <button
                type="button"
                onClick={() =>
                  setSelectedSources(
                    selectedSources.length === providers.length
                      ? ['internet_archive']
                      : providers.map((p) => p.id)
                  )
                }
                className="text-xs text-sky-400 hover:text-sky-300 hover:underline"
              >
                {selectedSources.length === providers.length ? 'Apenas ativas sem chave' : 'Selecionar todas'}
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {providers.map((provider) => {
                const selected = selectedSources.includes(provider.id);
                return (
                  <button
                    key={provider.id}
                    type="button"
                    onClick={() => toggleSource(provider.id)}
                    aria-pressed={selected}
                    className={`min-h-[36px] rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                      selected
                        ? 'border-violet-500/70 bg-violet-600/20 text-slate-50'
                        : 'border-slate-800 bg-[#0b0f1b] text-slate-400 hover:border-slate-700 hover:text-slate-200'
                    }`}
                  >
                    <span>{provider.name}</span>
                    {!provider.configured && (
                      <span className="ml-1.5 text-[11px] text-slate-400">(sem chave)</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Recent searches */}
        {searchHistory.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-800/70 pt-4 text-xs">
            <span className="inline-flex items-center gap-1.5 text-slate-400">
              <Clock className="h-3.5 w-3.5" />
              <span>Recentes:</span>
            </span>
            {searchHistory.slice(0, 6).map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => {
                  setQuery(entry.query);
                  setMediaFilter(entry.type);
                  runSearch(entry.query, entry.type, selectedSources);
                }}
                className="rounded-md px-2 py-1 text-slate-300 transition-colors hover:bg-slate-800 hover:text-sky-300"
              >
                {entry.query}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Error */}
      {error && (
        <div className="flex items-start gap-3 rounded-2xl border border-rose-500/35 bg-rose-950/25 p-4 text-sm text-rose-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Per-provider status feedback */}
      {notices.length > 0 && !loading && (
        <section className="space-y-2 border-b border-slate-800/70 pb-5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
            <span className="font-medium tabular-nums">
              {results.length} resultado{results.length === 1 ? '' : 's'} real
              {results.length === 1 ? '' : 'is'} encontrado{results.length === 1 ? '' : 's'}
            </span>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-400">
              {notices
                .filter((n) => n.status === 'ok')
                .map((n) => (
                  <span key={n.provider} className="tabular-nums">
                    {n.providerLabel}: <strong className="text-sky-300">{n.resultCount}</strong>
                  </span>
                ))}
            </div>
          </div>

          {notices.some((n) => n.status === 'unconfigured' || n.status === 'error') && (
            <div className="space-y-1 pt-1">
              {notices
                .filter((n) => n.status === 'unconfigured' || n.status === 'error')
                .map((n) => (
                  <p
                    key={`${n.provider}-${n.status}`}
                    className="flex items-start gap-2 text-xs text-slate-400"
                  >
                    <Info
                      className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                        n.status === 'error' ? 'text-amber-400' : 'text-blue-400'
                      }`}
                    />
                    <span>
                      <strong className="font-medium text-slate-300">{n.providerLabel}:</strong>{' '}
                      {n.message}
                    </span>
                  </p>
                ))}
            </div>
          )}
        </section>
      )}

      {/* Loading skeleton */}
      {loading && (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="overflow-hidden rounded-2xl border border-slate-800/70 bg-[#121726]"
            >
              <div className="aspect-[16/10] w-full animate-pulse bg-slate-800/70" />
              <div className="space-y-3 p-4">
                <div className="h-3 w-28 animate-pulse rounded bg-slate-800" />
                <div className="h-4 w-4/5 animate-pulse rounded bg-slate-800" />
                <div className="h-3 w-1/2 animate-pulse rounded bg-slate-800" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Empty pre-search */}
      {!loading && !hasSearched && (
        <div className="rounded-2xl border border-slate-800/80 bg-[#121726]/60 px-6 py-12 text-center">
          <p className="text-base font-medium text-slate-200">
            Digite um termo para pesquisar nas fontes selecionadas
          </p>
          <p className="mx-auto mt-1.5 max-w-lg text-sm text-slate-400">
            O Internet Archive já funciona imediatamente sem chave de API para áudios e vídeos com
            download oficial. Configure chaves adicionais em Configurações para expandir para Jamendo,
            Pexels, Pixabay, YouTube, Spotify e SoundCloud.
          </p>
        </div>
      )}

      {/* No results */}
      {!loading && hasSearched && results.length === 0 && !error && (
        <div className="rounded-2xl border border-slate-800/80 bg-[#121726] px-6 py-12 text-center">
          <p className="text-base font-medium text-slate-200">
            Nenhum resultado encontrado para &ldquo;{query}&rdquo;
          </p>
          <p className="mt-1.5 text-sm text-slate-400">
            Tente termos mais amplos, altere o filtro de Áudio/Vídeo ou inclua o Internet Archive nas
            fontes selecionadas.
          </p>
        </div>
      )}

      {/* Results grid */}
      {!loading && results.length > 0 && (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((item) => (
            <MediaCard
              key={item.id}
              item={item}
              isPlaying={playingItemId === item.id && isPlaying}
              isInPlaylist={savedItemIds.has(item.id)}
              onPlay={onPlayItem}
              onDownloadFormat={onDownloadFormat}
              onAddToPlaylist={onAddToPlaylist}
            />
          ))}
        </div>
      )}
    </div>
  );
}
