import type { MediaFormat, MediaItem, ProviderNotice } from '../../../shared/types.ts';
import { safeExternalUrl, safeFetch, sanitizeFileName, sanitizeText } from '../../utils/security.ts';

interface ArchiveSearchDoc {
  identifier?: string;
}

interface ArchiveFileEntry {
  name?: string;
  format?: string;
  size?: string;
  length?: string;
  width?: string;
  height?: string;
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

const VIDEO_EXTENSIONS: Record<string, { ext: string; mime: string; label: string; priority: number }> = {
  '.mp4': { ext: 'mp4', mime: 'video/mp4', label: 'MP4', priority: 1 },
  '.webm': { ext: 'webm', mime: 'video/webm', label: 'WEBM', priority: 2 },
  '.ogv': { ext: 'ogv', mime: 'video/ogg', label: 'OGV', priority: 3 },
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

export async function fetchInternetArchiveVideoItem(identifier: string): Promise<MediaItem | null> {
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

  const formatsByKey = new Map<string, { format: MediaFormat; priority: number; duration?: number }>();

  for (const file of files) {
    if (!file.name) continue;
    const lowerName = file.name.toLowerCase();
    const matchedKey = Object.keys(VIDEO_EXTENSIONS).find((ext) => lowerName.endsWith(ext));
    if (!matchedKey) continue;

    if (lowerName.includes('.thumbs/')) continue;

    const spec = VIDEO_EXTENSIONS[matchedKey];
    const sizeBytes = file.size && /^\d+$/.test(file.size) ? Number(file.size) : undefined;
    if (sizeBytes !== undefined && sizeBytes <= 0) continue;

    const width = file.width && /^\d+$/.test(file.width) ? Number(file.width) : undefined;
    const height = file.height && /^\d+$/.test(file.height) ? Number(file.height) : undefined;
    const resolutionTag = height ? `${height}p` : undefined;
    const dedupeKey = `${matchedKey}-${resolutionTag || 'std'}`;

    const url = `https://archive.org/download/${encodeURIComponent(safeId)}/${encodeArchivePath(file.name)}`;
    const baseName = file.name.split('/').pop() || `${title}.${spec.ext}`;

    const format: MediaFormat = {
      id: `${safeId}-${spec.ext}-${resolutionTag || 'std'}`,
      label: resolutionTag ? `${spec.label} (${resolutionTag})` : spec.label,
      extension: spec.ext,
      mimeType: spec.mime,
      url,
      fileName: sanitizeFileName(baseName, spec.ext),
      sizeBytes,
      quality: resolutionTag || (file.format ? sanitizeText(file.format, 40) : spec.label),
      width,
      height,
    };

    const existing = formatsByKey.get(dedupeKey);
    if (!existing || (sizeBytes ?? 0) > (existing.format.sizeBytes ?? 0)) {
      formatsByKey.set(dedupeKey, {
        format,
        priority: spec.priority,
        duration: parseDuration(file.length),
      });
    }
  }

  const sortedEntries = Array.from(formatsByKey.values())
    .sort((a, b) => a.priority - b.priority || (b.format.height ?? 0) - (a.format.height ?? 0))
    .slice(0, 4);

  const formats = sortedEntries.map((entry) => entry.format);
  const durationSeconds = sortedEntries.find((entry) => entry.duration)?.duration;

  const previewFormat =
    formats.find((f) => f.extension === 'mp4') ||
    formats.find((f) => f.extension === 'webm') ||
    formats[0];

  const licenseUrl = safeExternalUrl(meta.licenseurl);

  return {
    id: `ia-video-${safeId}`,
    provider: 'internet_archive',
    providerLabel: 'Internet Archive',
    type: 'video',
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
        : 'Nenhum arquivo de vídeo diretamente acessível foi encontrado neste item.',
    formats,
  };
}

export async function searchInternetArchiveVideo(
  query: string,
  limit = 6
): Promise<{ items: MediaItem[]; notice: ProviderNotice }> {
  try {
    const cleanQuery = query.trim().replace(/[()"`\\]/g, ' ').slice(0, 120);
    // Prioritize title and creator matches for higher search relevance
    const luceneQuery = cleanQuery
      ? `(title:(${cleanQuery}) OR creator:(${cleanQuery}) OR description:(${cleanQuery})) AND mediatype:(movies) AND format:("MPEG4" OR "h.264")`
      : `mediatype:(movies) AND collection:(opensource_movies OR prelinger OR stock_footage) AND format:("MPEG4" OR "h.264")`;

    const params = new URLSearchParams({
      q: luceneQuery,
      output: 'json',
      rows: String(Math.min(Math.max(limit, 1), 10)),
      page: '1',
      'sort[]': cleanQuery ? 'downloads desc' : 'week desc',
    });
    params.append('fl[]', 'identifier');

    const searchRes = await safeFetch(`https://archive.org/advancedsearch.php?${params.toString()}`, {}, 9000);
    if (!searchRes.ok) {
      return {
        items: [],
        notice: {
          provider: 'internet_archive',
          providerLabel: 'Internet Archive',
          status: 'error',
          resultCount: 0,
          message: `Internet Archive (Vídeos) respondeu com status ${searchRes.status}.`,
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

    const settled = await Promise.allSettled(identifiers.map((id) => fetchInternetArchiveVideoItem(id)));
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
            ? 'Tempo limite excedido ao consultar vídeos no Internet Archive.'
            : 'Falha de conexão ao consultar vídeos no Internet Archive.',
      },
    };
  }
}
