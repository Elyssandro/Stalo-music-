import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Download,
  ExternalLink,
  ListPlus,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { MediaFormat, MediaItem } from '../../shared/types.ts';
import { formatDuration, isSafeHttpUrl } from '../utils/format.ts';
import { MediaThumb } from './MediaThumb.tsx';

interface MediaPlayerBarProps {
  item: MediaItem | null;
  autoplay: boolean;
  isPlaying: boolean;
  hasPrev?: boolean;
  hasNext?: boolean;
  onPrev?: () => void;
  onNext?: () => void;
  onPlayingChange: (playing: boolean) => void;
  onClose: () => void;
  onDownloadFormat: (item: MediaItem, format: MediaFormat) => void;
  onAddToPlaylist: (item: MediaItem) => void;
}

export function MediaPlayerBar({
  item,
  autoplay,
  isPlaying,
  hasPrev = false,
  hasNext = false,
  onPrev,
  onNext,
  onPlayingChange,
  onClose,
  onDownloadFormat,
  onAddToPlaylist,
}: MediaPlayerBarProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [muted, setMuted] = useState(false);
  const [playbackError, setPlaybackError] = useState<string | null>(null);

  const isDirectAudio = Boolean(item && item.type === 'audio' && item.previewUrl);
  const isTheaterModal = Boolean(
    item &&
      ((item.type === 'video' && (item.previewUrl || item.embedUrl)) ||
        (item.type === 'audio' && !item.previewUrl && item.embedUrl))
  );

  useEffect(() => {
    setCurrentTime(0);
    setDuration(item?.durationSeconds ?? 0);
    setPlaybackError(null);
  }, [item?.id, item?.durationSeconds]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !isDirectAudio || !item?.previewUrl) return;

    audio.src = item.previewUrl;
    audio.load();

    if (autoplay) {
      audio
        .play()
        .then(() => onPlayingChange(true))
        .catch(() => onPlayingChange(false));
    }
  }, [item?.id, item?.previewUrl, isDirectAudio, autoplay, onPlayingChange]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !isDirectAudio) return;

    if (isPlaying && audio.paused) {
      audio.play().catch(() => {
        setPlaybackError('Não foi possível iniciar a reprodução automática neste navegador.');
        onPlayingChange(false);
      });
    } else if (!isPlaying && !audio.paused) {
      audio.pause();
    }
  }, [isPlaying, isDirectAudio, onPlayingChange]);

  if (!item) return null;

  const safeSource = isSafeHttpUrl(item.sourceUrl) ? item.sourceUrl : undefined;
  const safeEmbed = isSafeHttpUrl(item.embedUrl) ? item.embedUrl : undefined;
  const safePreview = isSafeHttpUrl(item.previewUrl) ? item.previewUrl : undefined;
  const hasDownload = item.downloadable && item.formats.length > 0;

  if (isTheaterModal) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Reprodução de ${item.title}`}
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#06080f]/85 p-4 backdrop-blur-sm"
      >
        <div className="w-full max-w-4xl overflow-hidden rounded-2xl border border-slate-800 bg-[#121726] shadow-2xl">
          <div className="flex items-center justify-between gap-4 border-b border-slate-800 px-5 py-4">
            <div className="min-w-0">
              <p className="text-xs text-sky-400">
                {item.providerLabel} · {item.type === 'video' ? 'Vídeo' : 'Áudio'}
              </p>
              <h2 className="truncate text-base font-semibold text-slate-100">{item.title}</h2>
              <p className="truncate text-xs text-slate-400">{item.artist}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar player"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="bg-black">
            {item.type === 'video' && safePreview ? (
              <video
                key={item.id}
                src={safePreview}
                poster={item.thumbnailUrl}
                controls
                autoPlay={autoplay}
                playsInline
                className="aspect-video max-h-[65vh] w-full bg-black"
                onError={() =>
                  setPlaybackError(
                    'Não foi possível reproduzir o vídeo diretamente. Tente abrir na fonte oficial.'
                  )
                }
              />
            ) : safeEmbed ? (
              <iframe
                key={item.id}
                src={safeEmbed}
                title={item.title}
                className={item.type === 'video' ? 'aspect-video w-full' : 'h-[180px] w-full'}
                allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
              />
            ) : null}
          </div>

          {playbackError && (
            <div className="flex items-center gap-2 border-t border-slate-800 bg-rose-950/40 px-5 py-3 text-xs text-rose-200">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
              <span>{playbackError}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
            <p className="text-xs text-slate-400">
              {item.licenseName || 'Verifique os termos de uso na fonte original'}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onAddToPlaylist(item)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-700 px-3.5 py-2 text-xs font-medium whitespace-nowrap text-slate-200 transition-colors hover:border-violet-500/60 hover:text-sky-300"
              >
                <ListPlus className="h-3.5 w-3.5" />
                <span>Salvar na playlist</span>
              </button>
              {hasDownload && (
                <button
                  type="button"
                  onClick={() => onDownloadFormat(item, item.formats[0])}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium whitespace-nowrap text-white transition-colors hover:bg-blue-500"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Baixar {item.formats[0].label}</span>
                </button>
              )}
              {safeSource && (
                <a
                  href={safeSource}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-700 px-3.5 py-2 text-xs font-medium whitespace-nowrap text-slate-200 transition-colors hover:border-sky-400/50 hover:text-sky-300"
                >
                  <span>Abrir na fonte</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Docked direct audio player bar
  return (
    <div className="fixed right-0 bottom-[62px] left-0 z-40 border-t border-slate-800 bg-[#0f1423]/95 px-4 py-2.5 backdrop-blur-md md:bottom-0 md:left-64">
      <audio
        ref={audioRef}
        muted={muted}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          if (Number.isFinite(e.currentTarget.duration)) {
            setDuration(e.currentTarget.duration);
          }
        }}
        onEnded={() => {
          if (hasNext && onNext) {
            onNext();
          } else {
            onPlayingChange(false);
          }
        }}
        onError={() => {
          setPlaybackError('Falha ao carregar o fluxo de áudio oficial.');
          onPlayingChange(false);
        }}
      />

      <div className="mx-auto flex max-w-6xl items-center gap-3 md:gap-5">
        {/* Track info */}
        <div className="flex min-w-0 flex-1 items-center gap-3 md:max-w-xs">
          <MediaThumb
            src={item.thumbnailUrl}
            alt={item.title}
            type="audio"
            className="h-10 w-10 shrink-0 rounded-lg"
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-100">{item.title}</p>
            <p className="truncate text-xs text-slate-400">
              {item.artist} · {item.providerLabel}
            </p>
          </div>
        </div>

        {/* Playback controls & timeline */}
        <div className="flex flex-1 items-center gap-2 sm:gap-3">
          {(hasPrev || hasNext) && (
            <button
              type="button"
              disabled={!hasPrev}
              onClick={onPrev}
              aria-label="Faixa anterior"
              className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-300 transition-colors hover:bg-slate-800 disabled:opacity-30 sm:flex"
            >
              <SkipBack className="h-4 w-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => onPlayingChange(!isPlaying)}
            aria-label={isPlaying ? 'Pausar áudio' : 'Reproduzir áudio'}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-violet-600 text-white transition-colors hover:bg-violet-500"
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 translate-x-0.5" />}
          </button>

          {(hasPrev || hasNext) && (
            <button
              type="button"
              disabled={!hasNext}
              onClick={onNext}
              aria-label="Próxima faixa"
              className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-300 transition-colors hover:bg-slate-800 disabled:opacity-30 sm:flex"
            >
              <SkipForward className="h-4 w-4" />
            </button>
          )}

          <div className="hidden flex-1 items-center gap-2.5 sm:flex">
            <span className="w-10 text-right font-mono text-xs text-slate-400 tabular-nums">
              {formatDuration(currentTime)}
            </span>
            <input
              type="range"
              min={0}
              max={duration || 100}
              step={1}
              value={Math.min(currentTime, duration || 100)}
              onChange={(e) => {
                const next = Number(e.target.value);
                if (audioRef.current) {
                  audioRef.current.currentTime = next;
                }
                setCurrentTime(next);
              }}
              aria-label="Progresso da reprodução"
              className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-slate-800 accent-sky-400"
            />
            <span className="w-10 font-mono text-xs text-slate-400 tabular-nums">
              {formatDuration(duration)}
            </span>
          </div>
        </div>

        {/* Utility actions */}
        <div className="flex shrink-0 items-center gap-1.5">
          {playbackError && (
            <span className="hidden text-xs text-rose-400 lg:inline">{playbackError}</span>
          )}

          <button
            type="button"
            onClick={() => onAddToPlaylist(item)}
            aria-label="Adicionar à playlist"
            className="hidden h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-sky-300 sm:flex"
          >
            <ListPlus className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setMuted((prev) => !prev)}
            aria-label={muted ? 'Ativar som' : 'Silenciar'}
            className="hidden h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100 sm:flex"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>

          {hasDownload && (
            <button
              type="button"
              onClick={() => onDownloadFormat(item, item.formats[0])}
              aria-label={`Baixar ${item.title}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-medium whitespace-nowrap text-white transition-colors hover:bg-blue-500"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Baixar</span>
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar reprodutor"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
