import { useState } from 'react';
import { Film, Music } from 'lucide-react';
import type { MediaType } from '../../shared/types.ts';

interface MediaThumbProps {
  src?: string;
  alt: string;
  type: MediaType;
  className?: string;
}

export function MediaThumb({ src, alt, type, className = '' }: MediaThumbProps) {
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(src) && !failed;

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br from-[#181f36] via-[#13192b] to-[#1a1632] ${className}`}
    >
      {showImage ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-slate-400">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/15 text-sky-300">
            {type === 'video' ? <Film className="h-5 w-5" /> : <Music className="h-5 w-5" />}
          </div>
          <span className="line-clamp-1 max-w-full text-center text-xs text-slate-400">
            {type === 'video' ? 'Vídeo' : 'Áudio'}
          </span>
        </div>
      )}
    </div>
  );
}
