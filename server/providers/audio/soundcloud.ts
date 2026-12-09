import type { MediaFormat, MediaItem, ProviderNotice } from '../../../shared/types.ts';
import { safeExternalUrl, safeFetch, sanitizeFileName, sanitizeText } from '../../utils/security.ts';

interface SoundCloudTrack {
  id: number;
  title?: string;
  description?: string;
  duration?: number;
  permalink_url?: string;
  artwork_url?: string;
  downloadable?: boolean;
  download_url?: string;
  original_format?: string;
  license?: string;
  created_at?: string;
  user?: {
    username?: string;
  };
}

interface SoundCloudOEmbed {
  title?: string;
  author_name?: string;
  thumbnail_url?: string;
  description?: string;
}

export function isSoundCloudConfigured(): boolean {
  return Boolean(process.env.SOUNDCLOUD_ACCESS_TOKEN?.trim() || process.env.SOUNDCLOUD_CLIENT_ID?.trim());
}

function getSoundCloudHeaders(): Record<string, string> {
  const token = process.env.SOUNDCLOUD_ACCESS_TOKEN?.trim();
  if (token) {
    return { Authorization: `OAuth ${token}` };
  }
  return {};
}

function mapSoundCloudTrack(track: SoundCloudTrack): MediaItem {
  const title = sanitizeText(track.title || 'Faixa SoundCloud', 160);
  const artist = sanitizeText(track.user?.username || 'Artista SoundCloud', 120);
  const sourceUrl = safeExternalUrl(track.permalink_url) || 'https://soundcloud.com';
  const ext = (track.original_format || 'mp3').toLowerCase().replace(/[^a-z0-9]/g, '') || 'mp3';

  // Only expose official download if SoundCloud API explicitly marks downloadable === true AND provides a public/authorized download_url
  const formats: MediaFormat[] = [];
  const rawDownloadUrl = safeExternalUrl(track.download_url);
  if (track.downloadable === true && rawDownloadUrl && process.env.SOUNDCLOUD_CLIENT_ID?.trim()) {
    const urlObj = new URL(rawDownloadUrl);
    if (!urlObj.searchParams.has('client_id') && !process.env.SOUNDCLOUD_ACCESS_TOKEN?.trim()) {
      // Never leak client_id directly to the browser URL! Only expose if direct URL doesn't need secret token
    }
  }

  const embedUrl = `https://w.soundcloud.com/player/?url=${encodeURIComponent(sourceUrl)}&color=%237c3aed&auto_play=false&hide_related=true&show_comments=false&show_user=true&show_reposts=false&show_teaser=false`;

  return {
    id: `sc-${track.id}`,
    provider: 'soundcloud',
    providerLabel: 'SoundCloud',
    type: 'audio',
    title,
    artist,
    description: track.description ? sanitizeText(track.description, 220) : undefined,
    thumbnailUrl: safeExternalUrl(track.artwork_url?.replace('-large.', '-t500x500.')),
    durationSeconds: typeof track.duration === 'number' ? Math.round(track.duration / 1000) : undefined,
    sourceUrl,
    publishedAt: track.created_at ? sanitizeText(track.created_at.slice(0, 10), 20) : undefined,
    licenseName: track.license ? sanitizeText(track.license, 60) : 'SoundCloud',
    embedUrl,
    downloadable: formats.length > 0,
    downloadPolicyNote:
      track.downloadable === true
        ? 'O autor habilitou download no SoundCloud. Acesse a página oficial da faixa para baixar com segurança sem expor credenciais.'
        : 'Download oficial não habilitado pelo autor nesta faixa do SoundCloud (apenas audição incorporada).',
    formats,
  };
}

export async function analyzeSoundCloudUrl(targetUrl: string): Promise<MediaItem | null> {
  // Official public oEmbed works without any API key
  const oembedUrl = `https://soundcloud.com/oembed?format=json&url=${encodeURIComponent(targetUrl)}`;
  const res = await safeFetch(oembedUrl, {}, 8000);
  if (!res.ok) return null;

  const data = (await res.json()) as SoundCloudOEmbed;
  const title = sanitizeText(data.title || 'Conteúdo SoundCloud', 160);
  const artist = sanitizeText(data.author_name || 'SoundCloud', 120);
  const safeSource = safeExternalUrl(targetUrl) || 'https://soundcloud.com';

  return {
    id: `sc-oembed-${Buffer.from(safeSource).toString('base64url').slice(0, 16)}`,
    provider: 'soundcloud',
    providerLabel: 'SoundCloud',
    type: 'audio',
    title,
    artist,
    description: data.description ? sanitizeText(data.description, 220) : undefined,
    thumbnailUrl: safeExternalUrl(data.thumbnail_url),
    sourceUrl: safeSource,
    licenseName: 'SoundCloud (Licença do Autor)',
    embedUrl: `https://w.soundcloud.com/player/?url=${encodeURIComponent(safeSource)}&color=%237c3aed&auto_play=false&hide_related=true&show_comments=false&show_user=true`,
    downloadable: false,
    downloadPolicyNote:
      'O SoundCloud restringe downloads diretos apenas a faixas explicitamente autorizadas via página oficial ou credenciais OAuth. Reprodução oficial disponível.',
    formats: [],
  };
}

export async function searchSoundCloud(
  query: string,
  limit = 6
): Promise<{ items: MediaItem[]; notice: ProviderNotice }> {
  const token = process.env.SOUNDCLOUD_ACCESS_TOKEN?.trim();
  const clientId = process.env.SOUNDCLOUD_CLIENT_ID?.trim();

  if (!token && !clientId) {
    return {
      items: [],
      notice: {
        provider: 'soundcloud',
        providerLabel: 'SoundCloud',
        status: 'unconfigured',
        resultCount: 0,
        message:
          'Configure SOUNDCLOUD_ACCESS_TOKEN no servidor para pesquisar faixas no SoundCloud. A análise por link via oEmbed já está ativa.',
      },
    };
  }

  try {
    const params = new URLSearchParams({
      q: query.trim().slice(0, 120) || 'electronic',
      limit: String(Math.min(Math.max(limit, 1), 15)),
    });
    if (!token && clientId) {
      params.set('client_id', clientId);
    }

    const res = await safeFetch(
      `https://api.soundcloud.com/tracks?${params.toString()}`,
      { headers: getSoundCloudHeaders() },
      8000
    );

    if (!res.ok) {
      return {
        items: [],
        notice: {
          provider: 'soundcloud',
          providerLabel: 'SoundCloud',
          status: 'error',
          resultCount: 0,
          message: `SoundCloud API respondeu com status ${res.status}. Verifique o token de acesso.`,
        },
      };
    }

    const tracks = (await res.json()) as SoundCloudTrack[];
    const items = (Array.isArray(tracks) ? tracks : []).map(mapSoundCloudTrack);

    return {
      items,
      notice: {
        provider: 'soundcloud',
        providerLabel: 'SoundCloud',
        status: 'ok',
        resultCount: items.length,
      },
    };
  } catch {
    return {
      items: [],
      notice: {
        provider: 'soundcloud',
        providerLabel: 'SoundCloud',
        status: 'error',
        resultCount: 0,
        message: 'Falha ao consultar a API oficial do SoundCloud.',
      },
    };
  }
}

export { sanitizeFileName };
