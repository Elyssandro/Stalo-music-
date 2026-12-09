import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Download,
  ExternalLink,
  ListMusic,
  Pause,
  Pencil,
  Play,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { MediaFormat, MediaItem, Playlist } from '../../shared/types.ts';
import { MediaThumb } from '../components/MediaThumb.tsx';
import { formatDatePtBr, formatDuration, isSafeHttpUrl } from '../utils/format.ts';

interface PlaylistsPageProps {
  playlists: Playlist[];
  playingItemId: string | null;
  isPlaying: boolean;
  onCreatePlaylist: (name: string, description?: string) => Playlist;
  onUpdatePlaylist: (id: string, name: string, description?: string) => void;
  onDeletePlaylist: (id: string) => void;
  onRemoveTrack: (playlistId: string, itemId: string) => void;
  onMoveTrack: (playlistId: string, index: number, direction: 'up' | 'down') => void;
  onPlayFromPlaylist: (item: MediaItem, queue: MediaItem[]) => void;
  onDownloadFormat: (item: MediaItem, format: MediaFormat) => void;
  onGoToSearch: () => void;
}

export function PlaylistsPage({
  playlists,
  playingItemId,
  isPlaying,
  onCreatePlaylist,
  onUpdatePlaylist,
  onDeletePlaylist,
  onRemoveTrack,
  onMoveTrack,
  onPlayFromPlaylist,
  onDownloadFormat,
  onGoToSearch,
}: PlaylistsPageProps) {
  const [selectedId, setSelectedId] = useState<string | null>(playlists[0]?.id ?? null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [createName, setCreateName] = useState('');
  const [createDesc, setCreateDesc] = useState('');

  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const selectedPlaylist = useMemo(() => {
    if (!playlists.length) return null;
    return playlists.find((p) => p.id === selectedId) ?? playlists[0];
  }, [playlists, selectedId]);

  const totalDurationSeconds = useMemo(() => {
    if (!selectedPlaylist) return 0;
    return selectedPlaylist.items.reduce((acc, item) => acc + (item.durationSeconds ?? 0), 0);
  }, [selectedPlaylist]);

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = createName.trim();
    if (!trimmed) return;
    const created = onCreatePlaylist(trimmed, createDesc.trim());
    setSelectedId(created.id);
    setCreateName('');
    setCreateDesc('');
    setShowCreateForm(false);
  };

  const startEditing = (pl: Playlist) => {
    setEditName(pl.name);
    setEditDesc(pl.description ?? '');
    setEditing(true);
    setConfirmDeleteId(null);
  };

  const saveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlaylist || !editName.trim()) return;
    onUpdatePlaylist(selectedPlaylist.id, editName.trim(), editDesc.trim());
    setEditing(false);
  };

  return (
    <div className="space-y-8">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-slate-50 sm:text-3xl">Playlists</h1>
          <p className="text-sm text-slate-400">
            Crie coleções personalizadas, organize músicas e vídeos descobertos na busca e salve tudo
            localmente no navegador.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateForm((prev) => !prev)}
          className="inline-flex min-h-[42px] items-center gap-2 self-start rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold whitespace-nowrap text-white transition-colors hover:bg-violet-500 sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          <span>Nova playlist</span>
        </button>
      </header>

      {/* Create playlist panel */}
      {showCreateForm && (
        <form
          onSubmit={handleCreateSubmit}
          className="space-y-4 rounded-2xl border border-violet-500/35 bg-[#121726] p-5"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-100">Criar nova playlist</h2>
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              aria-label="Fechar formulário"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              type="text"
              value={createName}
              onChange={(e) => setCreateName(e.target.value)}
              placeholder="Nome da playlist"
              required
              maxLength={80}
              className="h-11 rounded-xl border border-slate-700/80 bg-[#0b0f1b] px-3.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
            />
            <input
              type="text"
              value={createDesc}
              onChange={(e) => setCreateDesc(e.target.value)}
              placeholder="Descrição (opcional)"
              maxLength={220}
              className="h-11 rounded-xl border border-slate-800 bg-[#0b0f1b] px-3.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="min-h-[38px] rounded-lg border border-slate-700 px-4 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!createName.trim()}
              className="min-h-[38px] rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
            >
              Criar playlist
            </button>
          </div>
        </form>
      )}

      {/* Empty state when no playlists exist */}
      {playlists.length === 0 ? (
        <div className="rounded-2xl border border-slate-800/80 bg-[#121726]/70 px-6 py-14 text-center">
          <ListMusic className="mx-auto h-7 w-7 text-sky-400" />
          <h2 className="mt-3 text-base font-semibold text-slate-100">
            Nenhuma playlist criada ainda
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-400">
            Crie sua primeira playlist agora ou clique em &ldquo;Playlist&rdquo; em qualquer música
            ou vídeo encontrado na busca para começar.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setShowCreateForm(true)}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-violet-600 px-5 py-2 text-xs font-semibold text-white hover:bg-violet-500"
            >
              <Plus className="h-4 w-4" />
              <span>Criar primeira playlist</span>
            </button>
            <button
              type="button"
              onClick={onGoToSearch}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-700 px-5 py-2 text-xs font-medium text-slate-200 hover:border-sky-400/50 hover:text-sky-300"
            >
              <Search className="h-4 w-4" />
              <span>Explorar na busca</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Playlists list */}
          <aside className="space-y-2 lg:col-span-4">
            <p className="text-xs font-medium text-slate-400">
              Suas playlists ({playlists.length})
            </p>
            <div className="space-y-2">
              {playlists.map((pl) => {
                const active = selectedPlaylist?.id === pl.id;
                return (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(pl.id);
                      setEditing(false);
                      setConfirmDeleteId(null);
                    }}
                    className={`flex w-full items-center justify-between gap-3 rounded-2xl border p-4 text-left transition-colors ${
                      active
                        ? 'border-violet-500/60 bg-violet-600/15 text-slate-50'
                        : 'border-slate-800/80 bg-[#121726] text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{pl.name}</p>
                      <p className="mt-0.5 truncate text-xs text-slate-400">
                        <span className="font-mono tabular-nums">{pl.items.length}</span>{' '}
                        {pl.items.length === 1 ? 'item' : 'itens'} · Atualizada{' '}
                        {formatDatePtBr(pl.updatedAt)}
                      </p>
                    </div>
                    <ListMusic
                      className={`h-4 w-4 shrink-0 ${active ? 'text-sky-400' : 'text-slate-500'}`}
                    />
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Selected playlist detail */}
          {selectedPlaylist && (
            <section className="space-y-5 rounded-2xl border border-slate-800/80 bg-[#121726] p-5 sm:p-6 lg:col-span-8">
              {editing ? (
                <form onSubmit={saveEdit} className="space-y-3 border-b border-slate-800/80 pb-5">
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    maxLength={80}
                    required
                    className="h-11 w-full rounded-xl border border-slate-700 bg-[#0b0f1b] px-3.5 text-sm font-semibold text-slate-100 focus:border-sky-400 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={editDesc}
                    onChange={(e) => setEditDesc(e.target.value)}
                    placeholder="Descrição da playlist (opcional)"
                    maxLength={220}
                    className="h-10 w-full rounded-xl border border-slate-800 bg-[#0b0f1b] px-3.5 text-xs text-slate-200 focus:border-sky-400 focus:outline-none"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-500"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Salvar alterações</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditing(false)}
                      className="min-h-[36px] rounded-lg border border-slate-700 px-3.5 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
                    >
                      Cancelar
                    </button>
                  </div>
                </form>
              ) : (
                <div className="flex flex-col justify-between gap-4 border-b border-slate-800/80 pb-5 sm:flex-row sm:items-start">
                  <div className="min-w-0 space-y-1.5">
                    <h2 className="text-xl font-bold text-slate-50">{selectedPlaylist.name}</h2>
                    {selectedPlaylist.description && (
                      <p className="text-sm text-slate-400">{selectedPlaylist.description}</p>
                    )}
                    <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-400">
                      <span className="font-mono tabular-nums">
                        {selectedPlaylist.items.length}{' '}
                        {selectedPlaylist.items.length === 1 ? 'faixa' : 'faixas'}
                      </span>
                      {totalDurationSeconds > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            Duração total {formatDuration(totalDurationSeconds)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {selectedPlaylist.items.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          onPlayFromPlaylist(selectedPlaylist.items[0], selectedPlaylist.items)
                        }
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-1.5 text-xs font-semibold whitespace-nowrap text-white hover:bg-violet-500"
                      >
                        <Play className="h-3.5 w-3.5" />
                        <span>Reproduzir</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => startEditing(selectedPlaylist)}
                      aria-label="Editar playlist"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 text-slate-300 hover:border-slate-700 hover:text-sky-300"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>

                    {confirmDeleteId === selectedPlaylist.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onDeletePlaylist(selectedPlaylist.id);
                            setConfirmDeleteId(null);
                          }}
                          className="min-h-[36px] rounded-lg bg-rose-600 px-3 text-xs font-medium text-white hover:bg-rose-500"
                        >
                          Confirmar
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[36px] rounded-lg border border-slate-700 px-2.5 text-xs text-slate-300 hover:bg-slate-800"
                        >
                          Cancelar
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(selectedPlaylist.id)}
                        aria-label="Excluir playlist"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 text-slate-400 hover:border-rose-500/40 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Tracks inside playlist */}
              {selectedPlaylist.items.length === 0 ? (
                <div className="py-10 text-center">
                  <p className="text-sm font-medium text-slate-200">
                    Esta playlist ainda não possui itens
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Pesquise músicas ou vídeos e clique em &ldquo;Playlist&rdquo; no cartão para
                    adicionar aqui.
                  </p>
                  <button
                    type="button"
                    onClick={onGoToSearch}
                    className="mt-4 inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
                  >
                    <Search className="h-3.5 w-3.5" />
                    <span>Ir para Pesquisar</span>
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-slate-800/70">
                  {selectedPlaylist.items.map((track, idx) => {
                    const activeTrack = playingItemId === track.id && isPlaying;
                    const canPlay = Boolean(track.previewUrl || track.embedUrl);
                    const hasDownload = track.downloadable && track.formats.length > 0;

                    return (
                      <div
                        key={track.id}
                        className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="w-5 shrink-0 text-right font-mono text-xs text-slate-500 tabular-nums">
                            {idx + 1}
                          </span>
                          <MediaThumb
                            src={track.thumbnailUrl}
                            alt={track.title}
                            type={track.type}
                            className="h-11 w-11 shrink-0 rounded-lg"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-slate-100">
                              {track.title}
                            </p>
                            <p className="truncate text-xs text-slate-400">
                              {track.artist} ·{' '}
                              <span className="text-sky-400">{track.providerLabel}</span>
                              {track.durationSeconds ? (
                                <>
                                  {' '}
                                  ·{' '}
                                  <span className="font-mono tabular-nums">
                                    {formatDuration(track.durationSeconds)}
                                  </span>
                                </>
                              ) : null}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5 self-end sm:self-auto">
                          {canPlay && (
                            <button
                              type="button"
                              onClick={() => onPlayFromPlaylist(track, selectedPlaylist.items)}
                              aria-label={activeTrack ? `Pausar ${track.title}` : `Reproduzir ${track.title}`}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-violet-600/20 text-sky-300 transition-colors hover:bg-violet-600 hover:text-white"
                            >
                              {activeTrack ? (
                                <Pause className="h-3.5 w-3.5" />
                              ) : (
                                <Play className="h-3.5 w-3.5 translate-x-0.5" />
                              )}
                            </button>
                          )}

                          {hasDownload && (
                            <button
                              type="button"
                              onClick={() => onDownloadFormat(track, track.formats[0])}
                              aria-label={`Baixar ${track.title}`}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 transition-colors hover:bg-slate-800 hover:text-sky-300"
                            >
                              <Download className="h-4 w-4" />
                            </button>
                          )}

                          {isSafeHttpUrl(track.sourceUrl) && (
                            <a
                              href={track.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Abrir fonte original de ${track.title}`}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-sky-300"
                            >
                              <ExternalLink className="h-4 w-4" />
                            </a>
                          )}

                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => onMoveTrack(selectedPlaylist.id, idx, 'up')}
                            aria-label="Mover faixa para cima"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100 disabled:opacity-30"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === selectedPlaylist.items.length - 1}
                            onClick={() => onMoveTrack(selectedPlaylist.id, idx, 'down')}
                            aria-label="Mover faixa para baixo"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100 disabled:opacity-30"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveTrack(selectedPlaylist.id, track.id)}
                            aria-label={`Remover ${track.title} da playlist`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
