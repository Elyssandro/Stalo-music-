import type { LinkAnalysisResult, MediaFormat, MediaType } from '../../shared/types.ts';
import { fetchInternetArchiveAudioItem } from '../providers/audio/internetArchiveAudio.ts';
import { fetchJamendoTrackById, isJamendoConfigured } from '../providers/audio/jamendo.ts';
import { analyzeSoundCloudUrl } from '../providers/audio/soundcloud.ts';
import { analyzeSpotifyUrl } from '../providers/audio/spotify.ts';
import { fetchInternetArchiveVideoItem } from '../providers/video/internetArchiveVideo.ts';
import { fetchPexelsVideoById, isPexelsConfigured } from '../providers/video/pexels.ts';
import { fetchPixabayVideoById, isPixabayConfigured } from '../providers/video/pixabay.ts';
import { analyzeYouTubeUrl } from '../providers/video/youtube.ts';
import {
  isAllowlistedMediaHost,
  safeFetch,
  sanitizeFileName,
  validatePublicHttpUrl,
} from '../utils/security.ts';

const DIRECT_MIME_MAP: Record<string, { type: MediaType; ext: string; label: string }> = {
  'audio/mpeg': { type: 'audio', ext: 'mp3', label: 'MP3' },
  'audio/mp3': { type: 'audio', ext: 'mp3', label: 'MP3' },
  'audio/ogg': { type: 'audio', ext: 'ogg', label: 'OGG' },
  'audio/wav': { type: 'audio', ext: 'wav', label: 'WAV' },
  'audio/x-wav': { type: 'audio', ext: 'wav', label: 'WAV' },
  'audio/flac': { type: 'audio', ext: 'flac', label: 'FLAC' },
  'audio/mp4': { type: 'audio', ext: 'm4a', label: 'M4A' },
  'audio/aac': { type: 'audio', ext: 'aac', label: 'AAC' },
  'video/mp4': { type: 'video', ext: 'mp4', label: 'MP4' },
  'video/webm': { type: 'video', ext: 'webm', label: 'WEBM' },
  'video/ogg': { type: 'video', ext: 'ogv', label: 'OGV' },
};

function matchesHost(hostname: string, domain: string): boolean {
  const lower = hostname.toLowerCase();
  return lower === domain || lower.endsWith(`.${domain}`);
}

export async function analyzeMediaLink(rawUrl: string): Promise<LinkAnalysisResult> {
  const validated = await validatePublicHttpUrl(rawUrl);
  if (!validated.ok || !validated.url) {
    return {
      valid: false,
      platform: 'unknown',
      platformLabel: 'Desconhecido',
      contentType: 'unknown',
      downloadable: false,
      formats: [],
      statusMessage: validated.error || 'URL inválida.',
      errorCode: validated.code || 'INVALID_URL',
    };
  }

  const parsed = validated.url;
  const host = parsed.hostname.toLowerCase();
  const normalizedUrl = parsed.toString();

  // 1. Internet Archive
  if (matchesHost(host, 'archive.org')) {
    const detailsMatch = parsed.pathname.match(/^\/(details|download|embed)\/([a-zA-Z0-9._-]+)/);
    const identifier = detailsMatch?.[2];
    if (!identifier) {
      return {
        valid: true,
        normalizedUrl,
        platform: 'internet_archive',
        platformLabel: 'Internet Archive',
        contentType: 'unknown',
        downloadable: false,
        formats: [],
        statusMessage:
          'Link do Internet Archive reconhecido, mas não aponta para um item específico (ex.: https://archive.org/details/identificador).',
        errorCode: 'NOT_FOUND',
      };
    }

    try {
      const metaRes = await safeFetch(
        `https://archive.org/metadata/${encodeURIComponent(identifier)}`,
        {},
        8000
      );
      if (!metaRes.ok) {
        return {
          valid: true,
          normalizedUrl,
          platform: 'internet_archive',
          platformLabel: 'Internet Archive',
          contentType: 'unknown',
          downloadable: false,
          formats: [],
          statusMessage: 'Item não encontrado no Internet Archive.',
          errorCode: 'NOT_FOUND',
        };
      }

      const metaJson = (await metaRes.json()) as { metadata?: { mediatype?: string } };
      const mediatype = (metaJson.metadata?.mediatype || '').toLowerCase();

      const item =
        mediatype === 'movies'
          ? await fetchInternetArchiveVideoItem(identifier)
          : await fetchInternetArchiveAudioItem(identifier);

      const fallbackItem =
        item && item.formats.length > 0
          ? item
          : mediatype === 'movies'
            ? await fetchInternetArchiveAudioItem(identifier)
            : await fetchInternetArchiveVideoItem(identifier);

      if (!fallbackItem) {
        return {
          valid: true,
          normalizedUrl,
          platform: 'internet_archive',
          platformLabel: 'Internet Archive',
          contentType: 'unknown',
          downloadable: false,
          formats: [],
          statusMessage: 'Não foi possível ler os metadados de mídia deste item no Internet Archive.',
          errorCode: 'NOT_FOUND',
        };
      }

      return {
        valid: true,
        normalizedUrl,
        platform: 'internet_archive',
        platformLabel: 'Internet Archive',
        contentType: fallbackItem.type,
        title: fallbackItem.title,
        artist: fallbackItem.artist,
        thumbnailUrl: fallbackItem.thumbnailUrl,
        durationSeconds: fallbackItem.durationSeconds,
        licenseName: fallbackItem.licenseName,
        licenseUrl: fallbackItem.licenseUrl,
        sourceUrl: fallbackItem.sourceUrl,
        previewUrl: fallbackItem.previewUrl,
        downloadable: fallbackItem.downloadable,
        formats: fallbackItem.formats,
        statusMessage: fallbackItem.downloadable
          ? `Conteúdo verificado no Internet Archive com ${fallbackItem.formats.length} formato(s) oficial(is) disponível(is).`
          : 'Este item no Internet Archive não possui arquivos de áudio ou vídeo diretamente acessíveis para download.',
      };
    } catch {
      return {
        valid: true,
        normalizedUrl,
        platform: 'internet_archive',
        platformLabel: 'Internet Archive',
        contentType: 'unknown',
        downloadable: false,
        formats: [],
        statusMessage: 'Erro de conexão ao consultar os metadados oficiais no Internet Archive.',
        errorCode: 'NETWORK_ERROR',
      };
    }
  }

  // 2. Jamendo
  if (matchesHost(host, 'jamendo.com')) {
    const match = parsed.pathname.match(/\/track\/(\d+)/);
    const trackId = match?.[1];

    if (!isJamendoConfigured()) {
      return {
        valid: true,
        normalizedUrl,
        platform: 'jamendo',
        platformLabel: 'Jamendo',
        contentType: 'audio',
        sourceUrl: normalizedUrl,
        downloadable: false,
        formats: [],
        statusMessage:
          'Link do Jamendo identificado. Configure JAMENDO_CLIENT_ID no servidor para consultar licenças e liberar os formatos oficiais de download.',
        errorCode: 'PROVIDER_UNCONFIGURED',
      };
    }

    if (!trackId) {
      return {
        valid: true,
        normalizedUrl,
        platform: 'jamendo',
        platformLabel: 'Jamendo',
        contentType: 'audio',
        sourceUrl: normalizedUrl,
        downloadable: false,
        formats: [],
        statusMessage: 'Informe um link direto de faixa do Jamendo (ex.: https://www.jamendo.com/track/123456).',
        errorCode: 'NOT_FOUND',
      };
    }

    const item = await fetchJamendoTrackById(trackId);
    if (!item) {
      return {
        valid: true,
        normalizedUrl,
        platform: 'jamendo',
        platformLabel: 'Jamendo',
        contentType: 'audio',
        downloadable: false,
        formats: [],
        statusMessage: 'Faixa não encontrada na API oficial do Jamendo.',
        errorCode: 'NOT_FOUND',
      };
    }

    return {
      valid: true,
      normalizedUrl,
      platform: 'jamendo',
      platformLabel: 'Jamendo',
      contentType: 'audio',
      title: item.title,
      artist: item.artist,
      thumbnailUrl: item.thumbnailUrl,
      durationSeconds: item.durationSeconds,
      licenseName: item.licenseName,
      licenseUrl: item.licenseUrl,
      sourceUrl: item.sourceUrl,
      previewUrl: item.previewUrl,
      downloadable: item.downloadable,
      formats: item.formats,
      statusMessage: item.downloadable
        ? 'Faixa Creative Commons verificada no Jamendo com download oficial liberado pelo artista.'
        : item.downloadPolicyNote || 'Download oficial não liberado pelo artista nesta faixa.',
    };
  }

  // 3. Pexels
  if (matchesHost(host, 'pexels.com')) {
    const idMatch = parsed.pathname.match(/\/video\/(?:[^/]+-)?(\d+)\/?/);
    const videoId = idMatch?.[1];
    if (!isPexelsConfigured()) {
      return {
        valid: true,
        normalizedUrl,
        platform: 'pexels',
        platformLabel: 'Pexels',
        contentType: 'video',
        sourceUrl: normalizedUrl,
        downloadable: false,
        formats: [],
        statusMessage:
          'Link do Pexels identificado. Configure PEXELS_API_KEY no servidor para consultar as resoluções MP4 oficiais.',
        errorCode: 'PROVIDER_UNCONFIGURED',
      };
    }

    if (!videoId) {
      return {
        valid: true,
        normalizedUrl,
        platform: 'pexels',
        platformLabel: 'Pexels',
        contentType: 'video',
        downloadable: false,
        formats: [],
        statusMessage: 'Cole um link de página de vídeo do Pexels (ex.: https://www.pexels.com/video/...-123456/).',
        errorCode: 'NOT_FOUND',
      };
    }

    const item = await fetchPexelsVideoById(videoId);
    if (!item) {
      return {
        valid: true,
        normalizedUrl,
        platform: 'pexels',
        platformLabel: 'Pexels',
        contentType: 'video',
        downloadable: false,
        formats: [],
        statusMessage: 'Vídeo não encontrado na API oficial do Pexels.',
        errorCode: 'NOT_FOUND',
      };
    }

    return {
      valid: true,
      normalizedUrl,
      platform: 'pexels',
      platformLabel: 'Pexels',
      contentType: 'video',
      title: item.title,
      artist: item.artist,
      thumbnailUrl: item.thumbnailUrl,
      durationSeconds: item.durationSeconds,
      licenseName: item.licenseName,
      licenseUrl: item.licenseUrl,
      sourceUrl: item.sourceUrl,
      previewUrl: item.previewUrl,
      downloadable: item.downloadable,
      formats: item.formats,
      statusMessage: `Vídeo oficial Pexels verificado com ${item.formats.length} resolução(ões) real(is).`,
    };
  }

  // 4. Pixabay
  if (matchesHost(host, 'pixabay.com')) {
    const idMatch = parsed.pathname.match(/\/videos\/(?:[^/]+-)?(\d+)\/?/);
    const videoId = idMatch?.[1];
    if (!isPixabayConfigured()) {
      return {
        valid: true,
        normalizedUrl,
        platform: 'pixabay',
        platformLabel: 'Pixabay',
        contentType: 'video',
        sourceUrl: normalizedUrl,
        downloadable: false,
        formats: [],
        statusMessage:
          'Link do Pixabay identificado. Configure PIXABAY_API_KEY no servidor para obter os arquivos oficiais.',
        errorCode: 'PROVIDER_UNCONFIGURED',
      };
    }

    if (!videoId) {
      return {
        valid: true,
        normalizedUrl,
        platform: 'pixabay',
        platformLabel: 'Pixabay',
        contentType: 'video',
        downloadable: false,
        formats: [],
        statusMessage: 'Cole um link direto de vídeo do Pixabay (ex.: https://pixabay.com/videos/nome-12345/).',
        errorCode: 'NOT_FOUND',
      };
    }

    const item = await fetchPixabayVideoById(videoId);
    if (!item) {
      return {
        valid: true,
        normalizedUrl,
        platform: 'pixabay',
        platformLabel: 'Pixabay',
        contentType: 'video',
        downloadable: false,
        formats: [],
        statusMessage: 'Vídeo não encontrado na API oficial do Pixabay.',
        errorCode: 'NOT_FOUND',
      };
    }

    return {
      valid: true,
      normalizedUrl,
      platform: 'pixabay',
      platformLabel: 'Pixabay',
      contentType: 'video',
      title: item.title,
      artist: item.artist,
      thumbnailUrl: item.thumbnailUrl,
      durationSeconds: item.durationSeconds,
      licenseName: item.licenseName,
      licenseUrl: item.licenseUrl,
      sourceUrl: item.sourceUrl,
      previewUrl: item.previewUrl,
      downloadable: item.downloadable,
      formats: item.formats,
      statusMessage: `Vídeo oficial Pixabay verificado com ${item.formats.length} opção(ões) real(is) de download.`,
    };
  }

  // 5. YouTube (Discovery / Official Embed ONLY)
  if (matchesHost(host, 'youtube.com') || host === 'youtu.be') {
    const item = await analyzeYouTubeUrl(parsed).catch(() => null);
    if (!item) {
      return {
        valid: true,
        normalizedUrl,
        platform: 'youtube',
        platformLabel: 'YouTube',
        contentType: 'video',
        sourceUrl: normalizedUrl,
        downloadable: false,
        formats: [],
        statusMessage:
          'Link do YouTube identificado, mas o vídeo não pôde ser consultado (pode ser privado ou inválido). Downloads do YouTube não são permitidos pela plataforma.',
        errorCode: 'PROTECTED_CONTENT',
      };
    }

    return {
      valid: true,
      normalizedUrl,
      platform: 'youtube',
      platformLabel: 'YouTube',
      contentType: 'video',
      title: item.title,
      artist: item.artist,
      thumbnailUrl: item.thumbnailUrl,
      licenseName: item.licenseName,
      sourceUrl: item.sourceUrl,
      embedUrl: item.embedUrl,
      downloadable: false,
      formats: [],
      statusMessage:
        'Vídeo identificado no YouTube. O STALO MUSIC respeita os termos da plataforma e não realiza extração de arquivos do YouTube — reprodução oficial incorporada disponível.',
      errorCode: 'PROTECTED_CONTENT',
    };
  }

  // 6. Spotify (Discovery / Official Embed ONLY)
  if (matchesHost(host, 'spotify.com')) {
    const item = await analyzeSpotifyUrl(normalizedUrl).catch(() => null);
    if (!item) {
      return {
        valid: true,
        normalizedUrl,
        platform: 'spotify',
        platformLabel: 'Spotify',
        contentType: 'audio',
        sourceUrl: normalizedUrl,
        downloadable: false,
        formats: [],
        statusMessage:
          'Link do Spotify identificado, mas não foi possível consultar os metadados públicos. O Spotify usa DRM e não permite downloads externos.',
        errorCode: 'PROTECTED_CONTENT',
      };
    }

    return {
      valid: true,
      normalizedUrl,
      platform: 'spotify',
      platformLabel: 'Spotify',
      contentType: 'audio',
      title: item.title,
      artist: item.artist,
      thumbnailUrl: item.thumbnailUrl,
      licenseName: item.licenseName,
      sourceUrl: item.sourceUrl,
      embedUrl: item.embedUrl,
      downloadable: false,
      formats: [],
      statusMessage:
        'Conteúdo identificado no Spotify. Por utilizar proteção DRM, não há opção oficial de download — utilize o player incorporado para ouvir a prévia oficial.',
      errorCode: 'PROTECTED_CONTENT',
    };
  }

  // 7. SoundCloud (oEmbed + Policy Notice)
  if (matchesHost(host, 'soundcloud.com')) {
    const item = await analyzeSoundCloudUrl(normalizedUrl).catch(() => null);
    if (!item) {
      return {
        valid: true,
        normalizedUrl,
        platform: 'soundcloud',
        platformLabel: 'SoundCloud',
        contentType: 'audio',
        sourceUrl: normalizedUrl,
        downloadable: false,
        formats: [],
        statusMessage:
          'Link do SoundCloud identificado, mas não foi possível consultar os metadados públicos desta faixa.',
        errorCode: 'NOT_FOUND',
      };
    }

    return {
      valid: true,
      normalizedUrl,
      platform: 'soundcloud',
      platformLabel: 'SoundCloud',
      contentType: 'audio',
      title: item.title,
      artist: item.artist,
      thumbnailUrl: item.thumbnailUrl,
      licenseName: item.licenseName,
      sourceUrl: item.sourceUrl,
      embedUrl: item.embedUrl,
      downloadable: false,
      formats: [],
      statusMessage:
        'Faixa identificada no SoundCloud via oEmbed oficial. O download só é disponibilizado quando o artista habilita explicitamente na plataforma oficial.',
      errorCode: 'PROTECTED_CONTENT',
    };
  }

  // 8. Authorized direct media file from allowlisted open hosts only (safe HEAD check)
  if (isAllowlistedMediaHost(host)) {
    try {
      const headRes = await safeFetch(normalizedUrl, { method: 'HEAD', redirect: 'manual' }, 7000);
      if (headRes.ok) {
        const rawMime = (headRes.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
        const mediaSpec = DIRECT_MIME_MAP[rawMime];
        if (mediaSpec) {
          const contentLengthRaw = headRes.headers.get('content-length');
          const sizeBytes =
            contentLengthRaw && /^\d+$/.test(contentLengthRaw) ? Number(contentLengthRaw) : undefined;
          const rawFile = decodeURIComponent(parsed.pathname.split('/').pop() || `arquivo.${mediaSpec.ext}`);
          const fileName = sanitizeFileName(rawFile, mediaSpec.ext);
          const format: MediaFormat = {
            id: `direct-${mediaSpec.ext}`,
            label: `${mediaSpec.label} (Arquivo Direto Verificado)`,
            extension: mediaSpec.ext,
            mimeType: rawMime,
            url: normalizedUrl,
            fileName,
            sizeBytes,
          };

          return {
            valid: true,
            normalizedUrl,
            platform: 'direct_media',
            platformLabel: host,
            contentType: mediaSpec.type,
            title: fileName,
            artist: host,
            sourceUrl: normalizedUrl,
            previewUrl: normalizedUrl,
            licenseName: 'Verifique a licença na fonte original',
            downloadable: true,
            formats: [format],
            statusMessage: `Arquivo direto ${mediaSpec.label} verificado e acessível em fonte autorizada.`,
          };
        }
      }
    } catch {
      // Fall through to unsupported message
    }
  }

  return {
    valid: true,
    normalizedUrl,
    platform: 'unknown',
    platformLabel: host,
    contentType: 'unknown',
    sourceUrl: normalizedUrl,
    downloadable: false,
    formats: [],
    statusMessage:
      'Plataforma não suportada ou sem API oficial de download autorizada. O STALO MUSIC analisa links do Internet Archive, Jamendo, Pexels, Pixabay, SoundCloud, YouTube e Spotify.',
    errorCode: 'UNSUPPORTED_PLATFORM',
  };
}
