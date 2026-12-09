import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  Link2,
  ListPlus,
  Loader2,
  Play,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type {
  ActiveDownload,
  LinkAnalysisResult,
  MediaFormat,
  MediaItem,
} from '../../shared/types.ts';
import { MediaThumb } from '../components/MediaThumb.tsx';
import { analyzeLink } from '../services/api.ts';
import { formatBytes, formatDatePtBr, formatDuration, isSafeHttpUrl } from '../utils/format.ts';

interface DownloadsPageProps {
  initialLinkUrl: string;
  activeDownloads: ActiveDownload[];
  onPlayItem: (item: MediaItem) => void;
  onDownloadFormat: (item: MediaItem, format: MediaFormat) => void;
  onAddToPlaylist: (item: MediaItem) => void;
  onRetryDownload: (download: ActiveDownload) => void;
  onOpenExternalSource: (download: ActiveDownload) => void;
}

export function DownloadsPage({
  initialLinkUrl,
  activeDownloads,
  onPlayItem,
  onDownloadFormat,
  onAddToPlaylist,
  onRetryDownload,
  onOpenExternalSource,
}: DownloadsPageProps) {
  const [urlInput, setUrlInput] = useState(initialLinkUrl);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<LinkAnalysisResult | null>(null);
  const [requestError, setRequestError] = useState<string | null>(null);

  const runAnalysis = async (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    setAnalyzing(true);
    setRequestError(null);
    setAnalysis(null);
    try {
      const result = await analyzeLink(trimmed);
      setAnalysis(result);
    } catch {
      setRequestError('Não foi possível contatar o servidor para analisar este endereço.');
    } finally {
      setAnalyzing(false);
    }
  };

  useEffect(() => {
    if (initialLinkUrl.trim()) {
      setUrlInput(initialLinkUrl);
      runAnalysis(initialLinkUrl);
    }
  }, [initialLinkUrl]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runAnalysis(urlInput);
  };

  const buildPlayableItem = (res: LinkAnalysisResult): MediaItem => ({
    id: `link-${Date.now()}`,
    provider: res.platform === 'direct_media' || res.platform === 'unknown' ? 'internet_archive' : res.platform,
    providerLabel: res.platformLabel,
    type: res.contentType === 'video' ? 'video' : 'audio',
    title: res.title || res.platformLabel,
    artist: res.artist || res.platformLabel,
    thumbnailUrl: res.thumbnailUrl,
    durationSeconds: res.durationSeconds,
    sourceUrl: res.sourceUrl || res.normalizedUrl || urlInput,
    licenseName: res.licenseName,
    licenseUrl: res.licenseUrl,
    previewUrl: res.previewUrl,
    embedUrl: res.embedUrl,
    downloadable: res.downloadable,
    formats: res.formats,
  });

  return (
    <div className="space-y-10">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold text-slate-50 sm:text-3xl">Downloads e Análise de Link</h1>
        <p className="text-sm text-slate-400">
          Cole um endereço para validar a plataforma, checar permissões oficiais e listar apenas os
          formatos realmente autorizados para download.
        </p>
      </header>

      {/* Link Analyzer Tool */}
      <section className="space-y-6 rounded-2xl border border-slate-800/80 bg-[#121726] p-5 sm:p-7">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-slate-100">Busca por link</h2>
          <p className="text-xs leading-relaxed text-slate-400">
            Compatível com Internet Archive, Jamendo, Pexels, Pixabay (com verificação de download
            oficial), e SoundCloud, YouTube e Spotify (identificação de metadados e player oficial,
            sem extração de mídia protegida).
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Link2 className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://archive.org/details/... ou link do YouTube, Spotify, Jamendo, Pexels..."
              aria-label="Endereço da mídia para analisar"
              required
              className="h-12 w-full rounded-xl border border-slate-700/80 bg-[#0b0f1b] pr-4 pl-11 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={analyzing || !urlInput.trim()}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 text-sm font-semibold whitespace-nowrap text-white transition-colors hover:bg-blue-500 disabled:opacity-50"
          >
            {analyzing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />}
            <span>{analyzing ? 'Analisando...' : 'Analisar link'}</span>
          </button>
        </form>

        {requestError && (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/35 bg-rose-950/25 p-4 text-sm text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{requestError}</span>
          </div>
        )}

        {/* Analysis Result */}
        {analysis && (
          <div className="space-y-5 border-t border-slate-800/80 pt-6">
            {/* Status header */}
            <div className="flex items-start gap-3">
              {analysis.downloadable ? (
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-sky-400" />
              ) : (
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
              )}
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
                  <span className="font-semibold text-sky-400">{analysis.platformLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {analysis.contentType === 'audio'
                      ? 'Áudio'
                      : analysis.contentType === 'video'
                        ? 'Vídeo'
                        : 'Tipo não identificado'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className={analysis.downloadable ? 'text-emerald-400' : 'text-amber-300'}>
                    {analysis.downloadable
                      ? 'Download oficial disponível'
                      : 'Sem download oficial disponível'}
                  </span>
                </div>
                <p className="text-sm leading-relaxed text-slate-200">{analysis.statusMessage}</p>
              </div>
            </div>

            {/* Metadata preview card */}
            {(analysis.title || analysis.previewUrl || analysis.embedUrl) && (
              <div className="flex flex-col gap-5 border-t border-slate-800/70 pt-5 sm:flex-row">
                <MediaThumb
                  src={analysis.thumbnailUrl}
                  alt={analysis.title || analysis.platformLabel}
                  type={analysis.contentType === 'video' ? 'video' : 'audio'}
                  className="aspect-video w-full shrink-0 rounded-xl sm:w-52"
                />

                <div className="min-w-0 flex-1 space-y-2.5">
                  <h3 className="text-lg font-semibold text-slate-50">
                    {analysis.title || 'Conteúdo identificado'}
                  </h3>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400">
                    {analysis.artist && <span>{analysis.artist}</span>}
                    {analysis.durationSeconds ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {formatDuration(analysis.durationSeconds)}
                        </span>
                      </>
                    ) : null}
                    {analysis.licenseName && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{analysis.licenseName}</span>
                      </>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2">
                    {(analysis.previewUrl || analysis.embedUrl) && (
                      <button
                        type="button"
                        onClick={() => onPlayItem(buildPlayableItem(analysis))}
                        className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-xs font-medium whitespace-nowrap text-white transition-colors hover:bg-violet-500"
                      >
                        <Play className="h-3.5 w-3.5" />
                        <span>
                          {analysis.embedUrl && !analysis.previewUrl
                            ? 'Abrir player oficial'
                            : 'Reproduzir agora'}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onAddToPlaylist(buildPlayableItem(analysis))}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-700 px-4 py-2 text-xs font-medium whitespace-nowrap text-slate-200 transition-colors hover:border-violet-500/60 hover:text-sky-300"
                    >
                      <ListPlus className="h-3.5 w-3.5" />
                      <span>Salvar na playlist</span>
                    </button>

                    {isSafeHttpUrl(analysis.sourceUrl || analysis.normalizedUrl) && (
                      <a
                        href={analysis.sourceUrl || analysis.normalizedUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-700 px-4 py-2 text-xs font-medium whitespace-nowrap text-slate-200 transition-colors hover:border-sky-400/50 hover:text-sky-300"
                      >
                        <span>Abrir página original</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Official formats table — ONLY rendered if downloadable && formats.length > 0 */}
            {analysis.downloadable && analysis.formats.length > 0 && (
              <div className="space-y-3 border-t border-slate-800/70 pt-5">
                <h3 className="text-sm font-semibold text-slate-100">
                  Formatos reais disponibilizados pela fonte ({analysis.formats.length})
                </h3>
                <div className="divide-y divide-slate-800/70 overflow-hidden rounded-xl border border-slate-800 bg-[#0b0f1b]">
                  {analysis.formats.map((format) => (
                    <div
                      key={format.id}
                      className="flex flex-col justify-between gap-3 px-4 py-3 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-100">{format.label}</p>
                        <p className="truncate font-mono text-xs text-slate-400 tabular-nums">
                          {format.fileName} · {format.mimeType} · {formatBytes(format.sizeBytes)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDownloadFormat(buildPlayableItem(analysis), format)}
                        className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold whitespace-nowrap text-white transition-colors hover:bg-blue-500"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Baixar {format.extension.toUpperCase()}</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Active & Session Downloads Manager */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-slate-100">Transferências desta sessão</h2>
            <p className="text-xs text-slate-400">
              Os arquivos são verificados no servidor e baixados diretamente da fonte oficial.
            </p>
          </div>
          <span className="font-mono text-xs text-slate-400 tabular-nums">
            {activeDownloads.length} registro{activeDownloads.length === 1 ? '' : 's'}
          </span>
        </div>

        {activeDownloads.length === 0 ? (
          <div className="rounded-2xl border border-slate-800/80 bg-[#121726]/60 px-6 py-10 text-center">
            <p className="text-sm font-medium text-slate-200">
              Nenhum download iniciado nesta sessão
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Pesquise uma mídia ou analise um link autorizado acima para acompanhar o progresso
              real aqui.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-800/80 overflow-hidden rounded-2xl border border-slate-800/80 bg-[#121726]">
            {activeDownloads.map((dl) => (
              <div key={dl.id} className="space-y-3 p-4 sm:p-5">
                <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-100">{dl.title}</p>
                    <p className="mt-0.5 truncate text-xs text-slate-400">
                      {dl.providerLabel} · {dl.formatLabel} · {dl.fileName}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="font-mono text-xs text-slate-400 tabular-nums">
                      {formatDatePtBr(dl.startedAt)}
                    </span>
                    {dl.status === 'completed' || dl.status === 'external_opened' || dl.status === 'direct_opened' ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>
                          {dl.status === 'completed'
                            ? 'Arquivo entregue ao navegador'
                            : dl.status === 'external_opened'
                              ? 'Arquivo aberto na fonte'
                              : 'Iniciado no navegador'}
                        </span>
                      </span>
                    ) : dl.status === 'needs_external_open' ? (
                      <button
                        type="button"
                        onClick={() => onOpenExternalSource(dl)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-500"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>Abrir arquivo na fonte oficial</span>
                      </button>
                    ) : dl.status === 'error' ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-400">
                        <AlertCircle className="h-3.5 w-3.5" />
                        <span>Falha</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-400">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>{dl.status === 'verifying' ? 'Verifying' : 'Baixando'}</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Progress bar when actively downloading */}
                {dl.status === 'downloading' && (
                  <div className="space-y-1.5">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-violet-500 via-blue-500 to-sky-400 transition-[width] duration-150"
                        style={{ width: `${dl.progressPercent ?? 18}%` }}
                      />
                    </div>
                    <div className="flex justify-between font-mono text-[11px] text-slate-400 tabular-nums">
                      <span>{dl.message}</span>
                      <span>
                        {dl.loadedBytes ? formatBytes(dl.loadedBytes) : ''}
                        {dl.totalBytes ? ` / ${formatBytes(dl.totalBytes)}` : ''}
                      </span>
                    </div>
                  </div>
                )}

                {dl.status !== 'downloading' && dl.message && (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                    <span>{dl.message}</span>
                    {dl.status === 'error' && (
                      <button
                        type="button"
                        onClick={() => onRetryDownload(dl)}
                        className="font-medium text-sky-400 hover:text-sky-300 hover:underline"
                      >
                        Tentar novamente
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
