import { useEffect, useState } from 'react';
import { ArrowRight, Link2, RefreshCw, Search, ShieldCheck } from 'lucide-react';
import type {
  MediaFilter,
  MediaFormat,
  MediaItem,
  ProviderInfo,
} from '../../shared/types.ts';
import { MediaCard } from '../components/MediaCard.tsx';
import { fetchDiscoverFeed } from '../services/api.ts';

interface HomePageProps {
  providers: ProviderInfo[];
  playingItemId: string | null;
  isPlaying: boolean;
  savedItemIds: Set<string>;
  onPlayItem: (item: MediaItem) => void;
  onDownloadFormat: (item: MediaItem, format: MediaFormat) => void;
  onAddToPlaylist: (item: MediaItem) => void;
  onQuickSearch: (query: string, type: MediaFilter) => void;
  onOpenLinkAnalyzer: (initialUrl?: string) => void;
  onOpenSettings: () => void;
}

const HERO_IMAGE = '/src/assets/images/stalo_music_hero_studio_1796776049558.jpg';

export function HomePage({
  providers,
  playingItemId,
  isPlaying,
  savedItemIds,
  onPlayItem,
  onDownloadFormat,
  onAddToPlaylist,
  onQuickSearch,
  onOpenLinkAnalyzer,
  onOpenSettings,
}: HomePageProps) {
  const [heroQuery, setHeroQuery] = useState('');
  const [discoverFilter, setDiscoverFilter] = useState<MediaFilter>('all');
  const [items, setItems] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const loadFeed = async (filter: MediaFilter) => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchDiscoverFeed(filter);
      setItems(data.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar descobertas.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFeed(discoverFilter);
  }, [discoverFilter]);

  const activeProvidersCount = providers.filter((p) => p.configured).length;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = heroQuery.trim();
    if (!trimmed) return;
    if (/^https?:\/\//i.test(trimmed)) {
      onOpenLinkAnalyzer(trimmed);
      return;
    }
    onQuickSearch(trimmed, discoverFilter);
  };

  return (
    <div className="space-y-10">
      {/* Hero section */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-800/80 bg-[#111626]">
        {!heroImgFailed && (
          <img
            src={HERO_IMAGE}
            alt="Estúdio acústico STALO MUSIC"
            onError={() => setHeroImgFailed(true)}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-55"
          />
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0a0d16]/95 via-[#0e1324]/82 to-[#131932]/65" />

        <div className="relative z-10 max-w-3xl px-6 py-10 sm:px-10 sm:py-14">
          <p className="text-xs font-medium tracking-wide text-sky-400">
            Acervos abertos · APIs oficiais · Respeito integral a licenças
          </p>
          <h1 className="mt-3 text-3xl leading-tight font-bold tracking-tight text-slate-50 sm:text-5xl">
            Descubra, reproduza e baixe mídias de fontes autorizadas
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
            Pesquise músicas, artistas e vídeos em múltiplos provedores oficiais ou cole um endereço
            para verificar formatos reais disponíveis para download sem contornar proteções.
          </p>

          <form onSubmit={handleSubmit} className="mt-7 flex flex-col gap-3 sm:flex-row">
            <label htmlFor="home-search-input" className="sr-only">
              Pesquisar músicas, artistas, vídeos ou colar link
            </label>
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="home-search-input"
                type="text"
                value={heroQuery}
                onChange={(e) => setHeroQuery(e.target.value)}
                placeholder="Buscar música, artista, vídeo ou colar um link https://..."
                className="h-12 w-full rounded-xl border border-slate-700/80 bg-[#0a0d16]/85 pr-4 pl-11 text-sm text-slate-100 placeholder:text-slate-400 focus:border-sky-400 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-violet-600 px-6 text-sm font-semibold whitespace-nowrap text-white transition-colors hover:bg-violet-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
            >
              <span>Pesquisar</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-300">
            <button
              type="button"
              onClick={() => onOpenLinkAnalyzer()}
              className="inline-flex items-center gap-1.5 font-medium text-sky-300 transition-colors hover:text-sky-200 hover:underline"
            >
              <Link2 className="h-3.5 w-3.5" />
              <span>Analisar um link diretamente</span>
            </button>
            <span className="text-slate-600" aria-hidden="true">
              ·
            </span>
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1.5 text-slate-300 transition-colors hover:text-slate-100 hover:underline"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-violet-400" />
              <span className="tabular-nums">
                {activeProvidersCount} de {providers.length || 7} fontes ativas no servidor
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* Live Discovery Catalog */}
      <section className="space-y-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-xl font-semibold text-slate-50 sm:text-2xl">
              Catálogo aberto em destaque
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Conteúdo real carregado agora das fontes públicas e APIs configuradas no backend.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div
              role="group"
              aria-label="Filtrar destaques por tipo"
              className="inline-flex rounded-xl border border-slate-800 bg-[#101524] p-1"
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
                  onClick={() => setDiscoverFilter(tab.id)}
                  className={`min-h-[34px] rounded-lg px-3.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    discoverFilter === tab.id
                      ? 'bg-violet-600 text-white'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => loadFeed(discoverFilter)}
              disabled={loading}
              aria-label="Atualizar catálogo"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-800 bg-[#101524] text-slate-300 transition-colors hover:border-slate-700 hover:text-sky-300 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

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

        {!loading && error && (
          <div className="rounded-2xl border border-rose-500/30 bg-rose-950/20 p-6 text-sm text-rose-200">
            <p className="font-medium">Não foi possível carregar o catálogo em destaque.</p>
            <p className="mt-1 text-rose-300/80">{error}</p>
            <button
              type="button"
              onClick={() => loadFeed(discoverFilter)}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-rose-500/20 px-4 py-2 text-xs font-medium text-rose-100 hover:bg-rose-500/30"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Tentar novamente</span>
            </button>
          </div>
        )}

        {!loading && !error && items.length === 0 && (
          <div className="rounded-2xl border border-slate-800 bg-[#121726] p-8 text-center">
            <p className="text-sm font-medium text-slate-200">
              Nenhum item retornado pelas fontes neste momento.
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Tente atualizar o catálogo ou realizar uma busca específica na página Pesquisar.
            </p>
          </div>
        )}

        {!loading && !error && items.length > 0 && (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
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
      </section>

      {/* Real Provider Transparency Strip */}
      {providers.length > 0 && (
        <section className="border-t border-slate-800/80 pt-8">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-semibold text-slate-100">Fontes integradas</h2>
              <p className="text-xs text-slate-400">
                Cada provedor segue suas próprias regras de licença e disponibilidade oficial.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenSettings}
              className="self-start text-xs font-medium text-sky-400 hover:text-sky-300 hover:underline sm:self-auto"
            >
              Ver detalhes e variáveis de ambiente
            </button>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
            {providers.map((provider) => (
              <div
                key={provider.id}
                className="flex flex-col justify-between border-b border-slate-800/60 pb-4"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-100">{provider.name}</span>
                  <span
                    className={`text-xs font-medium ${
                      provider.configured ? 'text-sky-400' : 'text-slate-400'
                    }`}
                  >
                    {provider.configured ? 'Ativo' : 'Chave opcional'}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">{provider.policySummary}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
