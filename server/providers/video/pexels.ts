import type { MediaFormat, MediaItem, ProviderNotice } from '../../../shared/types.ts';
import { safeExternalUrl, safeFetch, sanitizeFileName, sanitizeText } from '../../utils/security.ts';

interface PexelsVideoFile {
  id: number;
  quality?: string;
  file_type?: string;
  width?: number;
  height?: number;
  link?: string;
  size?: number;
}

interface PexelsVideo {
  id: number;
  width?: number;
  height?: number;
  url?: string;
  image?: string;
  duration?: number;
  user?: {
    name?: string;
  };
  video_files?: PexelsVideoFile[];
}

export function isPexelsConfigured(): boolean {
  return Boolean(process.env.PEXELS_API_KEY?.trim());
}

function extractTitleFromSlug(url?: string, id?: number): string {
  if (url) {
    const match = url.match(/\/video\/([^/]+?)(?:-\d+)?\/?$/);
    if (match?.[1]) {
      return sanitizeText(
        match[1]
          .replace(/-/g, ' ')
          .replace(/\b\w/g, (char) => char.toUpperCase()),
        140
      );
    }
  }
  return `Vídeo Pexels #${id ?? ''}`.trim();
}

function mapPexelsVideo(video: PexelsVideo): MediaItem {
  const title = extractTitleFromSlug(video.url, video.id);
  const artist = sanitizeText(video.user?.name || 'Criador Pexels', 120);

  const seenQualities = new Set<string>();
  const formats: MediaFormat[] = [];

  const sortedFiles = [...(video.video_files ?? [])]
    .filter((f) => Boolean(safeExternalUrl(f.link)))
    .sort((a, b) => (b.height ?? 0) - (a.height ?? 0));

  for (const file of sortedFiles) {
    const url = safeExternalUrl(file.link);
    if (!url) continue;
    const heightLabel = file.height ? `${file.height}p` : file.quality?.toUpperCase() || 'HD';
    const ext = file.file_type?.includes('webm') ? 'webm' : 'mp4';
    const mime = file.file_type || (ext === 'webm' ? 'video/webm' : 'video/mp4');
    const dedupeKey = `${ext}-${heightLabel}`;
    if (seenQualities.has(dedupeKey)) continue;
    seenQualities.add(dedupeKey);

    formats.push({
      id: `pexels-${video.id}-${file.id}`,
      label: `${ext.toUpperCase()} (${heightLabel})`,
      extension: ext,
      mimeType: mime,
      url,
      fileName: sanitizeFileName(`${title} ${heightLabel}`, ext),
      sizeBytes: typeof file.size === 'number' && file.size > 0 ? file.size : undefined,
      quality: heightLabel,
      width: file.width,
      height: file.height,
    });
    if (formats.length >= 4) break;
  }

  const previewFormat = formats.find((f) => (f.height ?? 0) <= 720) || formats[formats.length - 1];

  return {
    id: `pexels-${video.id}`,
    provider: 'pexels',
    providerLabel: 'Pexels',
    type: 'video',
    title,
    artist,
    thumbnailUrl: safeExternalUrl(video.image),
    durationSeconds: typeof video.duration === 'number' ? video.duration : undefined,
    sourceUrl: safeExternalUrl(video.url) || `https://www.pexels.com/video/${video.id}/`,
    licenseName: 'Licença Pexels (Uso Gratuito Oficial)',
    licenseUrl: 'https://www.pexels.com/license/',
    previewUrl: previewFormat?.url,
    downloadable: formats.length > 0,
    formats,
  };
}

export async function fetchPexelsVideoById(videoId: string): Promise<MediaItem | null> {
  const apiKey = process.env.PEXELS_API_KEY?.trim();
  if (!apiKey || !/^\d+$/.test(videoId)) return null;

  const res = await safeFetch(
    `https://api.pexels.com/videos/videos/${encodeURIComponent(videoId)}`,
    { headers: { Authorization: apiKey } },
    8000
  );
  if (!res.ok) return null;
  const video = (await res.json()) as PexelsVideo;
  return video?.id ? mapPexelsVideo(video) : null;
}

export async function searchPexelsVideos(
  query: string,
  limit = 6
): Promise<{ items: MediaItem[]; notice: ProviderNotice }> {
  const apiKey = process.env.PEXELS_API_KEY?.trim();
  if (!apiKey) {
    return {
      items: [],
      notice: {
        provider: 'pexels',
        providerLabel: 'Pexels',
        status: 'unconfigured',
        resultCount: 0,
        message: 'Configure PEXELS_API_KEY no servidor para buscar vídeos gratuitos no Pexels.',
      },
    };
  }

  try {
    const perPage = String(Math.min(Math.max(limit, 1), 15));
    const endpoint = query.trim()
      ? `https://api.pexels.com/videos/search?query=${encodeURIComponent(query.trim().slice(0, 120))}&per_page=${perPage}`
      : `https://api.pexels.com/videos/popular?per_page=${perPage}`;

    const res = await safeFetch(endpoint, { headers: { Authorization: apiKey } }, 8000);
    if (!res.ok) {
      return {
        items: [],
        notice: {
          provider: 'pexels',
          providerLabel: 'Pexels',
          status: 'error',
          resultCount: 0,
          message: `Pexels API retornou status ${res.status}.`,
        },
      };
    }

    const json = (await res.json()) as { videos?: PexelsVideo[] };
    const items = (json.videos ?? []).map(mapPexelsVideo).filter((item) => item.formats.length > 0);

    return {
      items,
      notice: {
        provider: 'pexels',
        providerLabel: 'Pexels',
        status: 'ok',
        resultCount: items.length,
      },
    };
  } catch {
    return {
      items: [],
      notice: {
        provider: 'pexels',
        providerLabel: 'Pexels',
        status: 'error',
        resultCount: 0,
        message: 'Falha ao conectar com a API do Pexels.',
      },
    };
  }
}
