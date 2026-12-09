import type { MediaItem, ProviderNotice } from '../../../shared/types.ts';
import { safeExternalUrl, safeFetch, sanitizeText } from '../../utils/security.ts';

interface SpotifyTokenCache {
  token: string;
  expiresAt: number;
}

let cachedToken: SpotifyTokenCache | null = null;

interface SpotifyTrack {
  id: string;
  name: string;
  duration_ms?: number;
  preview_url?: string | null;
  external_urls?: { spotify?: string };
  artists?: Array<{ name?: string }>;
  album?: {
    name?: string;
    release_date?: string;
    images?: Array<{ url?: string }>;
  };
}

interface SpotifyOEmbed {
  title?: string;
  thumbnail_url?: string;
  provider_name?: string;
}

export function isSpotifyConfigured(): boolean {
  return Boolean(process.env.SPOTIFY_CLIENT_ID?.trim() && process.env.SPOTIFY_CLIENT_SECRET?.trim());
}

async function getSpotifyAccessToken(): Promise<string | null> {
  const clientId = process.env.SPOTIFY_CLIENT_ID?.trim();
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return null;

  if (cachedToken && cachedToken.expiresAt > Date.now() + 30_000) {
    return cachedToken.token;
  }

  const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  const res = await safeFetch(
    'https://accounts.spotify.com/api/token',
    {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: 'grant_type=client_credentials',
    },
    8000
  );

  if (!res.ok) return null;
  const data = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!data.access_token) return null;

  cachedToken = {
    token: data.access_token,
    expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000,
  };
  return cachedToken.token;
}

export async function analyzeSpotifyUrl(targetUrl: string): Promise<MediaItem | null> {
  const parsed = new URL(targetUrl);
  const pathMatch = parsed.pathname.match(/\/(track|album|playlist|episode)\/([a-zA-Z0-9]+)/);
  const kind = pathMatch?.[1] ?? 'track';
  const spotifyId = pathMatch?.[2];

  const oembedRes = await safeFetch(
    `https://open.spotify.com/oembed?url=${encodeURIComponent(targetUrl)}`,
    {},
    8000
  );
  if (!oembedRes.ok) return null;

  const data = (await oembedRes.json()) as SpotifyOEmbed;
  const safeSource = safeExternalUrl(targetUrl) || 'https://open.spotify.com';

  return {
    id: `spotify-${kind}-${spotifyId ?? 'link'}`,
    provider: 'spotify',
    providerLabel: 'Spotify',
    type: 'audio',
    title: sanitizeText(data.title || 'Conteúdo Spotify', 160),
    artist: 'Spotify (Catálogo Oficial)',
    thumbnailUrl: safeExternalUrl(data.thumbnail_url),
    sourceUrl: safeSource,
    licenseName: 'Direitos Reservados (Spotify / DRM)',
    embedUrl: spotifyId
      ? `https://open.spotify.com/embed/${kind}/${encodeURIComponent(spotifyId)}?utm_source=generator&theme=0`
      : undefined,
    downloadable: false,
    downloadPolicyNote:
      'O Spotify utiliza proteção DRM e não disponibiliza download oficial de arquivos externos. Disponível apenas para descoberta e prévia oficial.',
    formats: [],
  };
}

export async function searchSpotify(
  query: string,
  limit = 6
): Promise<{ items: MediaItem[]; notice: ProviderNotice }> {
  if (!isSpotifyConfigured()) {
    return {
      items: [],
      notice: {
        provider: 'spotify',
        providerLabel: 'Spotify',
        status: 'unconfigured',
        resultCount: 0,
        message:
          'Configure SPOTIFY_CLIENT_ID e SPOTIFY_CLIENT_SECRET para buscar faixas no Spotify (somente descoberta). A análise por link via oEmbed já está ativa.',
      },
    };
  }

  try {
    const token = await getSpotifyAccessToken();
    if (!token) {
      return {
        items: [],
        notice: {
          provider: 'spotify',
          providerLabel: 'Spotify',
          status: 'error',
          resultCount: 0,
          message: 'Falha na autenticação Client Credentials com o Spotify.',
        },
      };
    }

    const params = new URLSearchParams({
      q: query.trim().slice(0, 120) || 'brazilian music',
      type: 'track',
      limit: String(Math.min(Math.max(limit, 1), 15)),
    });

    const res = await safeFetch(
      `https://api.spotify.com/v1/search?${params.toString()}`,
      { headers: { Authorization: `Bearer ${token}` } },
      8000
    );

    if (!res.ok) {
      return {
        items: [],
        notice: {
          provider: 'spotify',
          providerLabel: 'Spotify',
          status: 'error',
          resultCount: 0,
          message: `Spotify Web API retornou status ${res.status}.`,
        },
      };
    }

    const json = (await res.json()) as { tracks?: { items?: SpotifyTrack[] } };
    const tracks = json.tracks?.items ?? [];

    const items: MediaItem[] = tracks.map((track) => {
      const artist = sanitizeText(
        (track.artists ?? []).map((a) => a.name).filter(Boolean).join(', ') || 'Artista Spotify',
        120
      );
      return {
        id: `spotify-${track.id}`,
        provider: 'spotify',
        providerLabel: 'Spotify',
        type: 'audio',
        title: sanitizeText(track.name, 160),
        artist,
        description: track.album?.name ? `Álbum: ${sanitizeText(track.album.name, 120)}` : undefined,
        thumbnailUrl: safeExternalUrl(track.album?.images?.[0]?.url),
        durationSeconds: track.duration_ms ? Math.round(track.duration_ms / 1000) : undefined,
        sourceUrl:
          safeExternalUrl(track.external_urls?.spotify) ||
          `https://open.spotify.com/track/${encodeURIComponent(track.id)}`,
        publishedAt: track.album?.release_date ? sanitizeText(track.album.release_date, 20) : undefined,
        licenseName: 'Direitos Reservados (Somente Descoberta)',
        previewUrl: safeExternalUrl(track.preview_url),
        embedUrl: `https://open.spotify.com/embed/track/${encodeURIComponent(track.id)}?utm_source=generator&theme=0`,
        downloadable: false,
        downloadPolicyNote:
          'Spotify é suportado exclusivamente para consulta, descoberta e prévia oficial. Não há download de arquivos protegidos.',
        formats: [],
      };
    });

    return {
      items,
      notice: {
        provider: 'spotify',
        providerLabel: 'Spotify',
        status: 'ok',
        resultCount: items.length,
      },
    };
  } catch {
    return {
      items: [],
      notice: {
        provider: 'spotify',
        providerLabel: 'Spotify',
        status: 'error',
        resultCount: 0,
        message: 'Não foi possível conectar à Spotify Web API.',
      },
    };
  }
}
