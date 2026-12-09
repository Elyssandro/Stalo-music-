import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  Info,
  ListCheck,
  ListPlus,
  Pause,
  Play,
  ShieldCheck,
} from 'lucide-react';
import type { MediaFormat, MediaItem } from '../../shared/types.ts';
import { formatBytes, formatDuration, isSafeHttpUrl } from '../utils/format.ts';
import { MediaThumb } from './MediaThumb.tsx';

interface MediaCardProps {
  item: MediaItem;
  isPlaying: boolean;
  isInPlaylist?: boolean;
  onPlay: (item: MediaItem) => void;
  onDownloadFormat: (item: MediaItem, format: MediaFormat) => void;
  onAddToPlaylist: (item: MediaItem) => void;
  isDownloading?: boolean;
}

export function MediaCard({
  item,
  isPlaying,
  isInPlaylist = false,
  onPlay,
  onDownloadFormat,
  onAddToPlaylist,
  isDownloading = false,
}: MediaCardProps) {
  const [formatsOpen, setFormatsOpen] = useState(false);

  const canPlay = Boolean(item.previewUrl || item.embedUrl);
  const hasOfficialDownload = item.downloadable && item.formats.length > 0;
  const safeSource = isSafeHttpUrl(item.sourceUrl) ? item.sourceUrl : undefined;
  const safeLicense = isSafeHttpUrl(item.licenseUrl) ? item.licenseUrl : undefined;

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-slate-800/80 bg-[#121726] transition-colors duration-200 hover:border-violet-500/40">
      {/* Thumbnail + Play overlay */}
      <div className="relative aspect-[16/10] w-full overflow-hidden">
        <MediaThumb
          src={item.thumbnailUrl}
          alt={`${item.title} — ${item.artist}`}
          type={item.type}
          className="h-full w-full"
        />

        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0a0d16]/85 via-[#0a0d16]/20 to-transparent" />

        {canPlay && (
          <button
            type="button"
            onClick={() => onPlay(item)}
            aria-label={isPlaying ? `Pausar ${item.title}` : `Reproduzir ${item.title}`}
            className="absolute right-3 bottom-3 flex h-11 w-11 items-center justify-center rounded-full bg-violet-600 text-white shadow-lg shadow-violet-950/50 transition-transform duration-150 hover:scale-105 hover:bg-violet-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 translate-x-0.5" />}
          </button>
        )}

        {item.durationSeconds ? (
          <span className="absolute bottom-3 left-3 font-mono text-xs font-medium text-slate-100 tabular-nums">
            {formatDuration(item.durationSeconds)}
          </span>
        ) : null}
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="min-w-0">
          {/* Unboxed clean metadata line (zero-pill discipline) */}
          <div className="mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
            <span className="font-medium text-sky-400">{item.providerLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{item.type === 'video' ? 'Vídeo' : 'Áudio'}</span>
            {item.publishedAt ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{item.publishedAt.slice(0, 10)}</span>
              </>
            ) : null}
          </div>

          <h3 className="line-clamp-2 text-[15px] leading-snug font-semibold text-slate-100">
            {item.title}
          </h3>
          <p className="mt-1 truncate text-sm text-slate-400">{item.artist}</p>
        </div>

        {/* License line */}
        {item.licenseName && (
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-sky-400" />
            {safeLicense ? (
              <a
                href={safeLicense}
                target="_blank"
                rel="noopener noreferrer"
                className="truncate transition-colors hover:text-sky-300 hover:underline"
              >
                {item.licenseName}
              </a>
            ) : (
              <span className="truncate">{item.licenseName}</span>
            )}
          </div>
        )}

        {/* Policy notice when download is not officially permitted */}
        {!hasOfficialDownload && item.downloadPolicyNote && (
          <p className="flex items-start gap-1.5 text-xs leading-relaxed text-slate-400">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-400" />
            <span>{item.downloadPolicyNote}</span>
          </p>
        )}

        {/* Actions */}
        <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-slate-800/70 pt-3">
          {canPlay && (
            <button
              type="button"
              onClick={() => onPlay(item)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-slate-800/90 px-3 py-1.5 text-xs font-medium whitespace-nowrap text-slate-100 transition-colors hover:bg-slate-700/90 focus-visible:outline-2 focus-visible:outline-sky-400"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{item.embedUrl && !item.previewUrl ? 'Player oficial' : isPlaying ? 'Pausar' : 'Reproduzir'}</span>
            </button>
          )}

          {hasOfficialDownload && item.formats.length === 1 && (
            <button
              type="button"
              disabled={isDownloading}
              onClick={() => onDownloadFormat(item, item.formats[0])}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium whitespace-nowrap text-white transition-colors hover:bg-blue-500 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-sky-400"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Baixar {item.formats[0].extension.toUpperCase()}</span>
            </button>
          )}

          {hasOfficialDownload && item.formats.length > 1 && (
            <button
              type="button"
              onClick={() => setFormatsOpen((prev) => !prev)}
              aria-expanded={formatsOpen}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium whitespace-nowrap text-white transition-colors hover:bg-blue-500 focus-visible:outline-2 focus-visible:outline-sky-400"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Formatos ({item.formats.length})</span>
              {formatsOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
          )}

          <button
            type="button"
            onClick={() => onAddToPlaylist(item)}
            aria-label={isInPlaylist ? `Gerenciar ${item.title} nas playlists` : `Adicionar ${item.title} à playlist`}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 ${
              isInPlaylist
                ? 'border-violet-500/60 bg-violet-600/15 text-sky-300'
                : 'border-slate-800 text-slate-300 hover:border-slate-700 hover:text-sky-300'
            }`}
          >
            {isInPlaylist ? <ListCheck className="h-3.5 w-3.5" /> : <ListPlus className="h-3.5 w-3.5" />}
            <span>{isInPlaylist ? 'Na playlist' : 'Playlist'}</span>
          </button>

          {safeSource && (
            <a
              href={safeSource}
              target="_blank"
              rel="noopener noreferrer"
              className="ml-auto inline-flex min-h-[38px] items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium whitespace-nowrap text-slate-400 transition-colors hover:text-sky-300"
              title="Abrir página original na fonte"
            >
              <span>Fonte</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>

        {/* Real formats list (only shown when user opens multi-format drawer) */}
        {hasOfficialDownload && formatsOpen && (
          <div className="space-y-1.5 border-t border-slate-800/70 pt-3">
            <p className="text-xs font-medium text-slate-300">Formatos oficiais disponíveis</p>
            <div className="divide-y divide-slate-800/60">
              {item.formats.map((format) => (
                <div key={format.id} className="flex items-center justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-slate-200">{format.label}</p>
                    <p className="font-mono text-[11px] text-slate-400 tabular-nums">
                      {formatBytes(format.sizeBytes)}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isDownloading}
                    onClick={() => onDownloadFormat(item, format)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-md bg-violet-600/90 px-2.5 py-1.5 text-xs font-medium whitespace-nowrap text-white transition-colors hover:bg-violet-500 disabled:opacity-60"
                  >
                    <Download className="h-3 w-3" />
                    <span>Baixar</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </article>
  );
}
