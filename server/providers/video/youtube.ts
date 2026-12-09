import type { MediaItem, ProviderNotice } from '../../../shared/types.ts';
import { safeExternalUrl, safeFetch, sanitizeText } from '../../utils/security.ts';

interface YouTubeSearchItem {
  id?: { videoId?: string };
  snippet?: {
    title?: string;
    description?: string;
    channelTitle?: string;
    publishedAt?: string;
    thumbnails?: {
      high?: { url?: string };
      medium?: { url?: string };
    };
  };
}

interface YouTubeOEmbed {
  title?: string;
  author_name?: string;
  thumbnail_url?: string;
}

export function isYouTubeConfigured(): boolean {
  return Boolean(process.env.YOUTUBE_API_KEY?.trim());
}

export function extractYouTubeVideoId(parsedUrl: URL): string | null {
  const host = parsedUrl.hostname.toLowerCase();
  if (host === 'youtu.be') {
    const id = parsedUrl.pathname.replace(/^\//, '').split('/')[0];
    return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
  }
  if (host === 'youtube.com' || host.endsWith('.youtube.com')) {
    const vParam = parsedUrl.searchParams.get('v');
    if (vParam && /^[a-zA-Z0-9_-]{11}$/.test(vParam)) return vParam;
    const match = parsedUrl.pathname.match(/^\/(embed|shorts|live)\/([a-zA-Z0-9_-]{11})/);
    if (match?.[2]) return match[2];
  }
  return null;
}

export async function analyzeYouTubeUrl(parsedUrl: URL): Promise<MediaItem | null> {
  const videoId = extractYouTubeVideoId(parsedUrl);
  const canonicalUrl = videoId ? `https://www.youtube.com/watch?v=${videoId}` : parsedUrl.toString();

  let data: YouTubeOEmbed = {};
  try {
    const oembedRes = await safeFetch(
      `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(canonicalUrl)}`,
      {},
      8000
    );
    if (oembedRes.ok) {
      data = (await oembedRes.json()) as YouTubeOEmbed;
    }
  } catch {
    // Gracefully fallback to videoId thumbnail and title if oEmbed fails or is restricted
  }

  if (!videoId && !canonicalUrl) return null;

  return {
    id: `yt-${videoId ?? 'link'}`,
    provider: 'youtube',
    providerLabel: 'YouTube',
    type: 'video',
    title: sanitizeText(data.title || (videoId ? `Vídeo YouTube (${videoId})` : 'Vídeo do YouTube'), 160),
    artist: sanitizeText(data.author_name || 'Canal YouTube', 120),
    thumbnailUrl: safeExternalUrl(
      data.thumbnail_url || (videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : undefined)
    ),
    sourceUrl: canonicalUrl,
    licenseName: 'Termos de Serviço do YouTube (Somente Descoberta)',
    embedUrl: videoId ? `https://www.youtube-nocookie.com/embed/${videoId}` : undefined,
    downloadable: false,
    downloadPolicyNote:
      'O YouTube não autoriza a extração ou download direto de arquivos por plataformas de terceiros. Reprodução oficial incorporada disponível.',
    formats: [],
  };
}

export async function searchYouTube(
  query: string,
  limit = 6
): Promise<{ items: MediaItem[]; notice: ProviderNotice }> {
  const apiKey = process.env.YOUTUBE_API_KEY?.trim();
  if (!apiKey) {
    return {
      items: [],
      notice: {
        provider: 'youtube',
        providerLabel: 'YouTube',
        status: 'unconfigured',
        resultCount: 0,
        message:
          'Configure YOUTUBE_API_KEY no servidor para buscar vídeos no YouTube (somente descoberta). A análise por link via oEmbed já está ativa.',
      },
    };
  }

  try {
    const params = new URLSearchParams({
      key: apiKey,
      part: 'snippet',
      type: 'video',
      q: query.trim().slice(0, 120) || 'official music video',
      maxResults: String(Math.min(Math.max(limit, 1), 15)),
      safeSearch: 'moderate',
    });

    const res = await safeFetch(
      `https://www.googleapis.com/youtube/v3/search?${params.toString()}`,
      {},
      8000
    );

    if (!res.ok) {
      return {
        items: [],
        notice: {
          provider: 'youtube',
          providerLabel: 'YouTube',
          status: 'error',
          resultCount: 0,
          message: `YouTube Data API retornou status ${res.status}.`,
        },
      };
    }

    const json = (await res.json()) as { items?: YouTubeSearchItem[] };
    const items: MediaItem[] = (json.items ?? [])
      .filter((entry) => Boolean(entry.id?.videoId))
      .map((entry) => {
        const videoId = entry.id!.videoId!;
        return {
          id: `yt-${videoId}`,
          provider: 'youtube',
          providerLabel: 'YouTube',
          type: 'video',
          title: sanitizeText(entry.snippet?.title || 'Vídeo YouTube', 160),
          artist: sanitizeText(entry.snippet?.channelTitle || 'Canal YouTube', 120),
          description: entry.snippet?.description ? sanitizeText(entry.snippet.description, 220) : undefined,
          thumbnailUrl: safeExternalUrl(
            entry.snippet?.thumbnails?.high?.url || entry.snippet?.thumbnails?.medium?.url
          ),
          sourceUrl: `https://www.youtube.com/watch?v=${videoId}`,
          publishedAt: entry.snippet?.publishedAt?.slice(0, 10),
          licenseName: 'YouTube (Descoberta e Reprodução Incorporada)',
          embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}`,
          downloadable: false,
          downloadPolicyNote:
            'YouTube é suportado exclusivamente para descoberta e reprodução oficial incorporada. Não realizamos extração de mídia protegida.',
          formats: [],
        };
      });

    return {
      items,
      notice: {
        provider: 'youtube',
        providerLabel: 'YouTube',
        status: 'ok',
        resultCount: items.length,
      },
    };
  } catch {
    return {
      items: [],
      notice: {
        provider: 'youtube',
        providerLabel: 'YouTube',
        status: 'error',
        resultCount: 0,
        message: 'Falha ao conectar com a YouTube Data API v3.',
      },
    };
  }
}
