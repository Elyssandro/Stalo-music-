import type { MediaFormat, MediaItem, ProviderNotice } from '../../../shared/types.ts';
import { safeExternalUrl, safeFetch, sanitizeFileName, sanitizeText } from '../../utils/security.ts';

interface JamendoTrack {
  id: string;
  name: string;
  duration: number;
  artist_name: string;
  album_name?: string;
  releasedate?: string;
  image?: string;
  album_image?: string;
  audio?: string;
  audiodownload?: string;
  audiodownload_allowed?: boolean;
  shareurl?: string;
  license_ccurl?: string;
}

interface JamendoResponse {
  headers?: {
    status?: string;
    error_message?: string;
  };
  results?: JamendoTrack[];
}

export function isJamendoConfigured(): boolean {
  return Boolean(process.env.JAMENDO_CLIENT_ID?.trim());
}

function mapJamendoTrack(track: JamendoTrack): MediaItem {
  const title = sanitizeText(track.name || 'Faixa Jamendo', 160);
  const artist = sanitizeText(track.artist_name || 'Artista Independente', 120);
  const downloadUrl = track.audiodownload_allowed ? safeExternalUrl(track.audiodownload) : undefined;
  const previewUrl = safeExternalUrl(track.audio);
  const formats: MediaFormat[] = [];

  if (downloadUrl) {
    formats.push({
      id: `jamendo-${track.id}-mp3`,
      label: 'MP3 (Download Oficial Jamendo)',
      extension: 'mp3',
      mimeType: 'audio/mpeg',
      url: downloadUrl,
      fileName: sanitizeFileName(`${artist} - ${title}`, 'mp3'),
      quality: 'MP3 Oficial',
    });
  }

  return {
    id: `jamendo-${track.id}`,
    provider: 'jamendo',
    providerLabel: 'Jamendo',
    type: 'audio',
    title,
    artist,
    description: track.album_name ? `Álbum: ${sanitizeText(track.album_name, 120)}` : undefined,
    thumbnailUrl: safeExternalUrl(track.album_image || track.image),
    durationSeconds: typeof track.duration === 'number' && track.duration > 0 ? track.duration : undefined,
    sourceUrl: safeExternalUrl(track.shareurl) || `https://www.jamendo.com/track/${encodeURIComponent(track.id)}`,
    publishedAt: track.releasedate ? sanitizeText(track.releasedate, 30) : undefined,
    licenseName: track.license_ccurl ? 'Creative Commons (Jamendo)' : 'Licença Jamendo',
    licenseUrl: safeExternalUrl(track.license_ccurl),
    previewUrl,
    downloadable: formats.length > 0,
    downloadPolicyNote:
      formats.length > 0
        ? undefined
        : 'O artista não liberou o download oficial desta faixa no Jamendo (apenas streaming).',
    formats,
  };
}

export async function fetchJamendoTrackById(trackId: string): Promise<MediaItem | null> {
  const clientId = process.env.JAMENDO_CLIENT_ID?.trim();
  if (!clientId || !/^\d+$/.test(trackId)) return null;

  const params = new URLSearchParams({
    client_id: clientId,
    format: 'json',
    id: trackId,
    audioformat: 'mp32',
  });

  const res = await safeFetch(`https://api.jamendo.com/v3.0/tracks/?${params.toString()}`, {}, 8000);
  if (!res.ok) return null;
  const json = (await res.json()) as JamendoResponse;
  const track = json.results?.[0];
  return track ? mapJamendoTrack(track) : null;
}

export async function searchJamendo(
  query: string,
  limit = 6
): Promise<{ items: MediaItem[]; notice: ProviderNotice }> {
  const clientId = process.env.JAMENDO_CLIENT_ID?.trim();
  if (!clientId) {
    return {
      items: [],
      notice: {
        provider: 'jamendo',
        providerLabel: 'Jamendo',
        status: 'unconfigured',
        resultCount: 0,
        message: 'Configure JAMENDO_CLIENT_ID no servidor para buscar músicas Creative Commons no Jamendo.',
      },
    };
  }

  try {
    const params = new URLSearchParams({
      client_id: clientId,
      format: 'json',
      limit: String(Math.min(Math.max(limit, 1), 20)),
      audioformat: 'mp32',
      include: 'licenses',
    });

    if (query.trim()) {
      params.set('namesearch', query.trim().slice(0, 120));
    } else {
      params.set('order', 'popularity_week');
    }

    const res = await safeFetch(`https://api.jamendo.com/v3.0/tracks/?${params.toString()}`, {}, 8000);
    if (!res.ok) {
      return {
        items: [],
        notice: {
          provider: 'jamendo',
          providerLabel: 'Jamendo',
          status: 'error',
          resultCount: 0,
          message: `Jamendo API retornou status ${res.status}.`,
        },
      };
    }

    const json = (await res.json()) as JamendoResponse;
    if (json.headers?.status === 'failed') {
      return {
        items: [],
        notice: {
          provider: 'jamendo',
          providerLabel: 'Jamendo',
          status: 'error',
          resultCount: 0,
          message: sanitizeText(json.headers.error_message || 'Erro na autenticação do Jamendo.', 140),
        },
      };
    }

    const items = (json.results ?? []).map(mapJamendoTrack);
    return {
      items,
      notice: {
        provider: 'jamendo',
        providerLabel: 'Jamendo',
        status: 'ok',
        resultCount: items.length,
      },
    };
  } catch {
    return {
      items: [],
      notice: {
        provider: 'jamendo',
        providerLabel: 'Jamendo',
        status: 'error',
        resultCount: 0,
        message: 'Não foi possível conectar à API do Jamendo.',
      },
    };
  }
}
