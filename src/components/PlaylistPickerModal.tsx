import { useState } from 'react';
import { Check, ListMusic, Plus, X } from 'lucide-react';
import type { MediaItem, Playlist } from '../../shared/types.ts';
import { MediaThumb } from './MediaThumb.tsx';

interface PlaylistPickerModalProps {
  item: MediaItem | null;
  playlists: Playlist[];
  onClose: () => void;
  onToggleItem: (playlistId: string, item: MediaItem) => void;
  onCreateAndAdd: (name: string, description: string, item: MediaItem) => void;
}

export function PlaylistPickerModal({
  item,
  playlists,
  onClose,
  onToggleItem,
  onCreateAndAdd,
}: PlaylistPickerModalProps) {
  const [newName, setNewName] = useState('');
  const [newDescription, setNewDescription] = useState('');

  if (!item) return null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    onCreateAndAdd(trimmed, newDescription.trim(), item);
    setNewName('');
    setNewDescription('');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Salvar mídia em playlist"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#06080f]/80 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-800 bg-[#121726] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-100">Salvar na playlist</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de playlists"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Selected track summary */}
        <div className="flex items-center gap-3 border-b border-slate-800/70 bg-[#0d1220] px-5 py-3.5">
          <MediaThumb
            src={item.thumbnailUrl}
            alt={item.title}
            type={item.type}
            className="h-11 w-11 shrink-0 rounded-lg"
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-slate-100">{item.title}</p>
            <p className="truncate text-xs text-slate-400">
              {item.artist} · {item.providerLabel}
            </p>
          </div>
        </div>

        {/* Existing playlists */}
        <div className="max-h-60 overflow-y-auto px-5 py-3">
          {playlists.length === 0 ? (
            <div className="py-5 text-center">
              <ListMusic className="mx-auto h-5 w-5 text-slate-500" />
              <p className="mt-2 text-xs text-slate-400">
                Você ainda não criou nenhuma playlist. Crie a primeira abaixo.
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {playlists.map((playlist) => {
                const included = playlist.items.some((track) => track.id === item.id);
                return (
                  <button
                    key={playlist.id}
                    type="button"
                    onClick={() => onToggleItem(playlist.id, item)}
                    className={`flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                      included
                        ? 'border-violet-500/60 bg-violet-600/15 text-slate-50'
                        : 'border-slate-800 bg-[#0b0f1b] text-slate-300 hover:border-slate-700 hover:text-slate-100'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{playlist.name}</p>
                      <p className="font-mono text-[11px] text-slate-400 tabular-nums">
                        {playlist.items.length}{' '}
                        {playlist.items.length === 1 ? 'item' : 'itens'}
                      </p>
                    </div>
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${
                        included
                          ? 'border-sky-400 bg-sky-500/20 text-sky-300'
                          : 'border-slate-700 text-transparent'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Inline create new playlist */}
        <form onSubmit={handleCreate} className="space-y-3 border-t border-slate-800 px-5 py-4">
          <p className="text-xs font-medium text-slate-300">Criar nova playlist</p>
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Nome da playlist (ex.: Foco, Estúdio, Favoritas)"
            maxLength={80}
            className="h-10 w-full rounded-lg border border-slate-700/80 bg-[#0b0f1b] px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
          />
          <input
            type="text"
            value={newDescription}
            onChange={(e) => setNewDescription(e.target.value)}
            placeholder="Descrição opcional"
            maxLength={220}
            className="h-9 w-full rounded-lg border border-slate-800 bg-[#0b0f1b] px-3 text-xs text-slate-200 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
          />
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] rounded-lg border border-slate-700 px-3.5 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800"
            >
              Concluir
            </button>
            <button
              type="submit"
              disabled={!newName.trim()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-violet-500 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Criar e adicionar</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
