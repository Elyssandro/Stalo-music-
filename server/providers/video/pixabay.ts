import type { MediaFormat, MediaItem, ProviderNotice } from '../../../shared/types.ts';
import { safeExternalUrl, safeFetch, sanitizeFileName, sanitizeText } from '../../utils/security.ts';

interface PixabayVideoVariant {
  url?: string;
  width?: number;
  height?: number;
  size?: number;
  thumbnail?: string;
}

interface PixabayVideoHit {
  id: number;
  pageURL?: string;
  tags?: string;
  duration?: number;
  user?: string;
  videos?: {
    large?: PixabayVideoVariant;
    medium?: PixabayVideoVariant;
    small?: PixabayVideoVariant;
    tiny?: PixabayVideoVariant;
  };
}

export function isPixabayConfigured(): boolean {
  return Boolean(process.env.PIXABAY_API_KEY?.trim());
}

function mapPixabayHit(hit: PixabayVideoHit): MediaItem {
  const tagsClean = sanitizeText(hit.tags || '', 120);
  const title = tagsClean
    ? tagsClean
        .split(',')[0]
        .trim()
        .replace(/\b\w/g, (c) => c.toUpperCase())
    : `Vídeo Pixabay #${hit.id}`;
  const artist = sanitizeText(hit.user || 'Criador Pixabay', 120);

  const variantEntries: Array<{ key: string; variant?: PixabayVideoVariant }> = [
    { key: 'large', variant: hit.videos?.large },
    { key: 'medium', variant: hit.videos?.medium },
    { key: 'small', variant: hit.videos?.small },
    { key: 'tiny', variant: hit.videos?.tiny },
  ];

  const formats: MediaFormat[] = [];
  let thumbnailUrl: string | undefined;

  for (const { key, variant } of variantEntries) {
    if (!variant?.url) continue;
    const url = safeExternalUrl(variant.url);
    if (!url) continue;
    if (!thumbnailUrl && variant.thumbnail) {
      thumbnailUrl = safeExternalUrl(variant.thumbnail);
    }
    const heightLabel = variant.height ? `${variant.height}p` : key.toUpperCase();
    formats.push({
      id: `pixabay-${hit.id}-${key}`,
      label: `MP4 (${heightLabel})`,
      extension: 'mp4',
      mimeType: 'video/mp4',
      url,
      fileName: sanitizeFileName(`${title} ${heightLabel}`, 'mp4'),
      sizeBytes: typeof variant.size === 'number' && variant.size > 0 ? variant.size : undefined,
      quality: heightLabel,
      width: variant.width,
      height: variant.height,
    });
  }

  const previewFormat =
    formats.find((f) => f.id.endsWith('-small') || f.id.endsWith('-medium')) || formats[formats.length - 1];

  return {
    id: `pixabay-${hit.id}`,
    provider: 'pixabay',
    providerLabel: 'Pixabay',
    type: 'video',
    title,
    artist,
    description: tagsClean ? `Tags: ${tagsClean}` : undefined,
    thumbnailUrl,
    durationSeconds: typeof hit.duration === 'number' ? hit.duration : undefined,
    sourceUrl: safeExternalUrl(hit.pageURL) || `https://pixabay.com/videos/id-${hit.id}/`,
    licenseName: 'Licença Pixabay (Gratuito Oficial)',
    licenseUrl: 'https://pixabay.com/service/license-summary/',
    previewUrl: previewFormat?.url,
    downloadable: formats.length > 0,
    formats,
  };
}

export async function fetchPixabayVideoById(videoId: string): Promise<MediaItem | null> {
  const apiKey = process.env.PIXABAY_API_KEY?.trim();
  if (!apiKey || !/^\d+$/.test(videoId)) return null;

  const params = new URLSearchParams({
    key: apiKey,
    id: videoId,
  });

  const res = await safeFetch(`https://pixabay.com/api/videos/?${params.toString()}`, {}, 8000);
  if (!res.ok) return null;
  const json = (await res.json()) as { hits?: PixabayVideoHit[] };
  const hit = json.hits?.[0];
  return hit ? mapPixabayHit(hit) : null;
}

export async function searchPixabayVideos(
  query: string,
  limit = 6
): Promise<{ items: MediaItem[]; notice: ProviderNotice }> {
  const apiKey = process.env.PIXABAY_API_KEY?.trim();
  if (!apiKey) {
    return {
      items: [],
      notice: {
        provider: 'pixabay',
        providerLabel: 'Pixabay',
        status: 'unconfigured',
        resultCount: 0,
        message: 'Configure PIXABAY_API_KEY no servidor para buscar vídeos gratuitos no Pixabay.',
      },
    };
  }

  try {
    const params = new URLSearchParams({
      key: apiKey,
      per_page: String(Math.min(Math.max(limit, 3), 20)),
      safesearch: 'true',
    });
    if (query.trim()) {
      params.set('q', query.trim().slice(0, 100));
    } else {
      params.set('order', 'popular');
    }

    const res = await safeFetch(`https://pixabay.com/api/videos/?${params.toString()}`, {}, 8000);
    if (!res.ok) {
      return {
        items: [],
        notice: {
          provider: 'pixabay',
          providerLabel: 'Pixabay',
          status: 'error',
          resultCount: 0,
          message: `Pixabay API retornou status ${res.status}.`,
        },
      };
    }

    const json = (await res.json()) as { hits?: PixabayVideoHit[] };
    const items = (json.hits ?? []).map(mapPixabayHit).filter((item) => item.formats.length > 0);

    return {
      items,
      notice: {
        provider: 'pixabay',
        providerLabel: 'Pixabay',
        status: 'ok',
        resultCount: items.length,
      },
    };
  } catch {
    return {
      items: [],
      notice: {
        provider: 'pixabay',
        providerLabel: 'Pixabay',
        status: 'error',
        resultCount: 0,
        message: 'Falha ao conectar com a API do Pixabay.',
      },
    };
  }
}
