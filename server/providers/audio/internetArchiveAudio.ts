import type { MediaFormat, MediaItem, ProviderNotice } from '../../../shared/types.ts';
import { safeExternalUrl, safeFetch, sanitizeFileName, sanitizeText } from '../../utils/security.ts';

interface ArchiveSearchDoc {
  identifier?: string;
  title?: string | string[];
  creator?: string | string[];
  description?: string | string[];
  date?: string;
  licenseurl?: string;
}

interface ArchiveFileEntry {
  name?: string;
  format?: string;
  size?: string;
  length?: string;
  bitrate?: string;
  source?: string;
}

interface ArchiveMetadataResponse {
  metadata?: {
    identifier?: string;
    title?: string | string[];
    creator?: string | string[];
    description?: string | string[];
    date?: string;
    licenseurl?: string;
    rights?: string;
  };
  files?: ArchiveFileEntry[];
}

const AUDIO_EXTENSIONS: Record<string, { ext: string; mime: string; label: string; priority: number }> = {
  '.mp3': { ext: 'mp3', mime: 'audio/mpeg', label: 'MP3', priority: 1 },
  '.ogg': { ext: 'ogg', mime: 'audio/ogg', label: 'OGG', priority: 2 },
  '.m4a': { ext: 'm4a', mime: 'audio/mp4', label: 'M4A', priority: 3 },
  '.flac': { ext: 'flac', mime: 'audio/flac', label: 'FLAC', priority: 4 },
  '.wav': { ext: 'wav', mime: 'audio/wav', label: 'WAV', priority: 5 },
};

function firstString(val?: string | string[]): string {
  if (Array.isArray(val)) return val[0] ?? '';
  return typeof val === 'string' ? val : '';
}

function parseDuration(raw?: string): number | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    const secs = Math.round(Number(trimmed));
    return secs > 0 ? secs : undefined;
  }
  const parts = trimmed.split(':').map(Number);
  if (parts.some((n) => Number.isNaN(n))) return undefined;
  if (parts.length === 2) return parts[0] * 60 + Math.round(parts[1]);
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + Math.round(parts[2]);
  return undefined;
}

function formatLicenseLabel(licenseUrl?: string, rights?: string): string {
  if (licenseUrl) {
    if (licenseUrl.includes('creativecommons.org/publicdomain/zero')) return 'Domínio Público (CC0)';
    if (licenseUrl.includes('creativecommons.org/publicdomain/mark')) return 'Domínio Público';
    if (licenseUrl.includes('creativecommons.org/licenses/by-nc-sa')) return 'Creative Commons BY-NC-SA';
    if (licenseUrl.includes('creativecommons.org/licenses/by-sa')) return 'Creative Commons BY-SA';
    if (licenseUrl.includes('creativecommons.org/licenses/by-nc')) return 'Creative Commons BY-NC';
    if (licenseUrl.includes('creativecommons.org/licenses/by')) return 'Creative Commons BY';
    if (licenseUrl.includes('creativecommons.org')) return 'Creative Commons';
  }
  if (rights) return sanitizeText(rights, 80);
  return 'Internet Archive (Acervo Aberto)';
}

function encodeArchivePath(fileName: string): string {
  return fileName
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

export async function fetchInternetArchiveAudioItem(identifier: string): Promise<MediaItem | null> {
  const safeId = identifier.trim();
  if (!safeId || !/^[a-zA-Z0-9._-]+$/.test(safeId)) return null;

  const metaRes = await safeFetch(`https://archive.org/metadata/${encodeURIComponent(safeId)}`, {}, 8000);
  if (!metaRes.ok) return null;

  const data = (await metaRes.json()) as ArchiveMetadataResponse;
  const meta = data.metadata;
  const files = Array.isArray(data.files) ? data.files : [];
  if (!meta) return null;

  const title = sanitizeText(firstString(meta.title) || safeId, 160);
  const artist = sanitizeText(firstString(meta.creator) || 'Internet Archive', 120);
  const description = sanitizeText(firstString(meta.description), 260);

  // Extract real audio files, keeping up to 1 best match per real extension (max 4 formats)
  const formatsByExt = new Map<string, { format: MediaFormat; priority: number; duration?: number }>();

  for (const file of files) {
    if (!file.name) continue;
    const lowerName = file.name.toLowerCase();
    const matchedKey = Object.keys(AUDIO_EXTENSIONS).find((ext) => lowerName.endsWith(ext));
    if (!matchedKey) continue;

    // Skip tiny sample/64kb preview variants if we already have a full file of the same extension
    if (lowerName.includes('_64kb.mp3') && formatsByExt.has('.mp3')) continue;

    const spec = AUDIO_EXTENSIONS[matchedKey];
    const sizeBytes = file.size && /^\d+$/.test(file.size) ? Number(file.size) : undefined;
    if (sizeBytes !== undefined && sizeBytes <= 0) continue;

    const url = `https://archive.org/download/${encodeURIComponent(safeId)}/${encodeArchivePath(file.name)}`;
    const baseName = file.name.split('/').pop() || `${title}.${spec.ext}`;
    const bitrate = file.bitrate ? `${Math.round(Number(file.bitrate))} kbps` : undefined;
    const format: MediaFormat = {
      id: `${safeId}-${spec.ext}`,
      label: bitrate ? `${spec.label} (${bitrate})` : spec.label,
      extension: spec.ext,
      mimeType: spec.mime,
      url,
      fileName: sanitizeFileName(baseName, spec.ext),
      sizeBytes,
      quality: file.format ? sanitizeText(file.format, 40) : spec.label,
      bitrate,
    };

    const existing = formatsByExt.get(matchedKey);
    if (!existing || (sizeBytes ?? 0) > (existing.format.sizeBytes ?? 0)) {
      formatsByExt.set(matchedKey, {
        format,
        priority: spec.priority,
        duration: parseDuration(file.length),
      });
    }
  }

  const sortedEntries = Array.from(formatsByExt.values())
    .sort((a, b) => a.priority - b.priority)
    .slice(0, 4);

  const formats = sortedEntries.map((entry) => entry.format);
  const durationSeconds = sortedEntries.find((entry) => entry.duration)?.duration;

  // Prefer MP3 or OGG for browser HTML5 audio preview
  const previewFormat =
    formats.find((f) => f.extension === 'mp3') ||
    formats.find((f) => f.extension === 'ogg') ||
    formats.find((f) => f.extension === 'm4a') ||
    formats[0];

  const licenseUrl = safeExternalUrl(meta.licenseurl);

  return {
    id: `ia-audio-${safeId}`,
    provider: 'internet_archive',
    providerLabel: 'Internet Archive',
    type: 'audio',
    title,
    artist,
    description: description || undefined,
    thumbnailUrl: `https://archive.org/services/img/${encodeURIComponent(safeId)}`,
    durationSeconds,
    sourceUrl: `https://archive.org/details/${encodeURIComponent(safeId)}`,
    publishedAt: meta.date ? sanitizeText(meta.date, 30) : undefined,
    licenseName: formatLicenseLabel(licenseUrl, meta.rights),
    licenseUrl,
    previewUrl: previewFormat?.url,
    downloadable: formats.length > 0,
    downloadPolicyNote:
      formats.length > 0
        ? undefined
        : 'Nenhum arquivo de áudio diretamente acessível foi encontrado neste item.',
    formats,
  };
}

export async function searchInternetArchiveAudio(
  query: string,
  limit = 6
): Promise<{ items: MediaItem[]; notice: ProviderNotice }> {
  try {
    const cleanQuery = query.trim().replace(/[()"`\\]/g, ' ').slice(0, 120);
    const luceneQuery = cleanQuery
      ? `(${cleanQuery}) AND mediatype:(audio) AND format:("VBR MP3" OR "MP3" OR "Ogg Vorbis")`
      : `mediatype:(audio) AND collection:(netlabels OR audio_music OR opensource_audio) AND format:("VBR MP3" OR "MP3")`;

    const params = new URLSearchParams({
      q: luceneQuery,
      output: 'json',
      rows: String(Math.min(Math.max(limit, 1), 12)),
      page: '1',
      'sort[]': cleanQuery ? 'downloads desc' : 'week desc',
    });
    params.append('fl[]', 'identifier');
    params.append('fl[]', 'title');
    params.append('fl[]', 'creator');

    const searchRes = await safeFetch(`https://archive.org/advancedsearch.php?${params.toString()}`, {}, 9000);
    if (!searchRes.ok) {
      return {
        items: [],
        notice: {
          provider: 'internet_archive',
          providerLabel: 'Internet Archive',
          status: 'error',
          resultCount: 0,
          message: `Internet Archive respondeu com status ${searchRes.status}.`,
        },
      };
    }

    const searchJson = (await searchRes.json()) as {
      response?: { docs?: ArchiveSearchDoc[] };
    };
    const docs = searchJson.response?.docs ?? [];
    const identifiers = docs
      .map((doc) => doc.identifier)
      .filter((id): id is string => typeof id === 'string' && id.length > 0)
      .slice(0, limit);

    const settled = await Promise.allSettled(identifiers.map((id) => fetchInternetArchiveAudioItem(id)));
    const items = settled
      .filter((res): res is PromiseFulfilledResult<MediaItem | null> => res.status === 'fulfilled')
      .map((res) => res.value)
      .filter((item): item is MediaItem => item !== null && item.formats.length > 0);

    return {
      items,
      notice: {
        provider: 'internet_archive',
        providerLabel: 'Internet Archive',
        status: 'ok',
        resultCount: items.length,
      },
    };
  } catch (err) {
    return {
      items: [],
      notice: {
        provider: 'internet_archive',
        providerLabel: 'Internet Archive',
        status: 'error',
        resultCount: 0,
        message:
          err instanceof Error && err.name === 'AbortError'
            ? 'Tempo limite excedido ao consultar o Internet Archive.'
            : 'Falha de conexão ao consultar áudios no Internet Archive.',
      },
    };
  }
}
