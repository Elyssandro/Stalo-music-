import { useMemo, useState } from 'react';
import { Clock, ExternalLink, Search, Trash2 } from 'lucide-react';
import type {
  DownloadHistoryEntry,
  MediaFilter,
  SearchHistoryEntry,
} from '../../shared/types.ts';
import { formatBytes, formatDatePtBr, isSafeHttpUrl } from '../utils/format.ts';

interface HistoryPageProps {
  downloadHistory: DownloadHistoryEntry[];
  searchHistory: SearchHistoryEntry[];
  onRemoveDownloadEntry: (id: string) => void;
  onClearDownloadHistory: () => void;
  onClearSearchHistory: () => void;
  onRunSearchFromHistory: (query: string, type: MediaFilter) => void;
}

export function HistoryPage({
  downloadHistory,
  searchHistory,
  onRemoveDownloadEntry,
  onClearDownloadHistory,
  onClearSearchHistory,
  onRunSearchFromHistory,
}: HistoryPageProps) {
  const [filterText, setFilterText] = useState('');
  const [confirmClearDownloads, setConfirmClearDownloads] = useState(false);

  const filteredDownloads = useMemo(() => {
    const term = filterText.trim().toLowerCase();
    if (!term) return downloadHistory;
    return downloadHistory.filter(
      (entry) =>
        entry.title.toLowerCase().includes(term) ||
        entry.artist.toLowerCase().includes(term) ||
        entry.providerLabel.toLowerCase().includes(term) ||
        entry.fileName.toLowerCase().includes(term)
    );
  }, [downloadHistory, filterText]);

  return (
    <div className="space-y-10">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-slate-50 sm:text-3xl">Histórico</h1>
          <p className="text-sm text-slate-400">
            Downloads realizados e pesquisas recentes armazenados localmente neste dispositivo.
          </p>
        </div>

        {downloadHistory.length > 0 && (
          <div className="flex items-center gap-2">
            {confirmClearDownloads ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onClearDownloadHistory();
                    setConfirmClearDownloads(false);
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-medium whitespace-nowrap text-white hover:bg-rose-500"
                >
                  Confirmar limpeza
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearDownloads(false)}
                  className="inline-flex min-h-[40px] items-center rounded-lg border border-slate-700 px-3.5 py-2 text-xs font-medium whitespace-nowrap text-slate-300 hover:bg-slate-800"
                >
                  Cancelar
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClearDownloads(true)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-800 bg-[#121726] px-4 py-2 text-xs font-medium whitespace-nowrap text-slate-300 transition-colors hover:border-rose-500/40 hover:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Limpar histórico de downloads</span>
              </button>
            )}
          </div>
        )}
      </header>

      {/* Downloads History */}
      <section className="space-y-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <h2 className="text-lg font-semibold text-slate-100">
            Downloads registrados ({downloadHistory.length})
          </h2>

          {downloadHistory.length > 0 && (
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                placeholder="Filtrar histórico..."
                aria-label="Filtrar histórico de downloads"
                className="h-10 w-full rounded-xl border border-slate-800 bg-[#121726] pr-3 pl-9 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
              />
            </div>
          )}
        </div>

        {downloadHistory.length === 0 ? (
          <div className="rounded-2xl border border-slate-800/80 bg-[#121726]/60 px-6 py-12 text-center">
            <Clock className="mx-auto h-6 w-6 text-slate-500" />
            <p className="mt-3 text-sm font-medium text-slate-200">
              Seu histórico de downloads está vazio
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Todos os arquivos baixados de fontes oficiais serão registrados automaticamente aqui
              com título, formato e data.
            </p>
          </div>
        ) : filteredDownloads.length === 0 ? (
          <div className="rounded-2xl border border-slate-800/80 bg-[#121726] px-6 py-8 text-center text-sm text-slate-400">
            Nenhum download corresponde ao filtro &ldquo;{filterText}&rdquo;.
          </div>
        ) : (
          <div className="divide-y divide-slate-800/70 overflow-hidden rounded-2xl border border-slate-800/80 bg-[#121726]">
            {filteredDownloads.map((entry) => (
              <div
                key={entry.id}
                className="flex flex-col justify-between gap-3 p-4 transition-colors hover:bg-slate-800/25 sm:flex-row sm:items-center sm:px-5"
              >
                <div className="min-w-0 space-y-1">
                  <p className="truncate text-sm font-semibold text-slate-100">{entry.title}</p>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
                    <span>{entry.artist}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-sky-400">{entry.providerLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{entry.formatLabel}</span>
                    {entry.sizeBytes ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{formatBytes(entry.sizeBytes)}</span>
                      </>
                    ) : null}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-3">
                  <span className="font-mono text-xs text-slate-400 tabular-nums">
                    {formatDatePtBr(entry.downloadedAt)}
                  </span>
                  {isSafeHttpUrl(entry.sourceUrl) && (
                    <a
                      href={entry.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Abrir fonte de ${entry.title}`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-sky-300"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => onRemoveDownloadEntry(entry.id)}
                    aria-label={`Remover ${entry.title} do histórico`}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Search History */}
      <section className="space-y-4 border-t border-slate-800/80 pt-8">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-slate-100">
            Pesquisas recentes ({searchHistory.length})
          </h2>
          {searchHistory.length > 0 && (
            <button
              type="button"
              onClick={onClearSearchHistory}
              className="text-xs font-medium text-slate-400 hover:text-rose-300 hover:underline"
            >
              Limpar pesquisas
            </button>
          )}
        </div>

        {searchHistory.length === 0 ? (
          <p className="text-xs text-slate-400">Nenhuma pesquisa salva localmente.</p>
        ) : (
          <div className="divide-y divide-slate-800/70 overflow-hidden rounded-2xl border border-slate-800/80 bg-[#121726]">
            {searchHistory.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onRunSearchFromHistory(item.query, item.type)}
                className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition-colors hover:bg-slate-800/30"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-100">{item.query}</p>
                  <p className="text-xs text-slate-400">
                    Filtro:{' '}
                    {item.type === 'audio' ? 'Áudio' : item.type === 'video' ? 'Vídeo' : 'Todos'}
                  </p>
                </div>
                <span className="shrink-0 font-mono text-xs text-slate-400 tabular-nums">
                  {formatDatePtBr(item.searchedAt)}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
