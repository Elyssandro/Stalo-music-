import type {
  ActiveDownload,
  DownloadHistoryEntry,
  MediaFormat,
  MediaType,
  ProviderId,
} from '../../shared/types.ts';
import { verifyDownloadUrl } from './api.ts';

const MAX_IN_MEMORY_BLOB_BYTES = 120 * 1024 * 1024; // 120 MB safety threshold for Blob progress download

export interface StartDownloadInput {
  title: string;
  artist: string;
  provider: ProviderId | 'direct_media';
  providerLabel: string;
  type: MediaType;
  sourceUrl: string;
  licenseName?: string;
  format: MediaFormat;
}

export interface DownloadCallbacks {
  onUpdate: (download: ActiveDownload) => void;
  onCompleteHistory?: (entry: DownloadHistoryEntry) => void;
}

function triggerBrowserAnchorDownload(href: string, fileName: string, openInNewTab = false): void {
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = fileName;
  anchor.rel = 'noopener noreferrer';
  if (openInNewTab) {
    anchor.target = '_blank';
  }
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

export async function executeAuthorizedDownload(
  input: StartDownloadInput,
  callbacks: DownloadCallbacks
): Promise<void> {
  const id = `dl-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = new Date().toISOString();

  const current: ActiveDownload = {
    id,
    title: input.title,
    artist: input.artist,
    provider: input.provider,
    providerLabel: input.providerLabel,
    type: input.type,
    formatLabel: input.format.label,
    fileName: input.format.fileName,
    url: input.format.url,
    sourceUrl: input.sourceUrl,
    status: 'verifying',
    totalBytes: input.format.sizeBytes,
    message: 'Verificando disponibilidade e tipo do arquivo oficial...',
    startedAt,
  };

  callbacks.onUpdate({ ...current });

  let verifiedUrl = input.format.url;
  let verifiedFileName = input.format.fileName;
  let verifiedSize = input.format.sizeBytes;

  try {
    const verification = await verifyDownloadUrl(input.format.url, input.format.fileName);
    if (!verification.available || !verification.url) {
      callbacks.onUpdate({
        ...current,
        status: 'error',
        message: verification.error || 'Arquivo oficial indisponível no momento.',
      });
      return;
    }

    verifiedUrl = verification.url;
    verifiedFileName = verification.fileName || input.format.fileName;
    if (verification.contentLength) {
      verifiedSize = verification.contentLength;
    }

    current.url = verifiedUrl;
    current.fileName = verifiedFileName;
    current.totalBytes = verifiedSize;
  } catch {
    callbacks.onUpdate({
      ...current,
      status: 'error',
      message: 'Falha ao validar o arquivo no servidor antes do download.',
    });
    return;
  }

  // If verifiedSize exceeds 120MB, require explicit external open button instead of auto popup
  if (verifiedSize && verifiedSize > MAX_IN_MEMORY_BLOB_BYTES) {
    callbacks.onUpdate({
      ...current,
      status: 'needs_external_open',
      message: 'Arquivo grande (>120MB). Toque em "Abrir arquivo na fonte oficial".',
    });
    return;
  }

  // Attempt direct CORS stream fetch for real byte-by-byte progress
  try {
    callbacks.onUpdate({
      ...current,
      status: 'downloading',
      progressPercent: 0,
      loadedBytes: 0,
      message: 'Baixando diretamente da fonte oficial...',
    });

    const response = await fetch(verifiedUrl, { mode: 'cors' });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const headerTotal = Number(response.headers.get('content-length')) || verifiedSize || 0;
    if (headerTotal > MAX_IN_MEMORY_BLOB_BYTES) {
      throw new Error('LARGE_FILE_FALLBACK');
    }

    if (response.body) {
      const reader = response.body.getReader();
      const chunks: BlobPart[] = [];
      let loaded = 0;
      let lastReportTime = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          loaded += value.byteLength;
          if (loaded > MAX_IN_MEMORY_BLOB_BYTES) {
            try {
              await reader.cancel();
            } catch {}
            throw new Error('LARGE_FILE_FALLBACK');
          }
          chunks.push(value);

          const now = Date.now();
          if (now - lastReportTime > 120) {
            lastReportTime = now;
            const percent =
              headerTotal > 0 ? Math.min(99, Math.round((loaded / headerTotal) * 100)) : undefined;
            callbacks.onUpdate({
              ...current,
              status: 'downloading',
              loadedBytes: loaded,
              totalBytes: headerTotal || undefined,
              progressPercent: percent,
              message:
                percent !== undefined
                  ? `Transferindo arquivo oficial (${percent}%)...`
                  : 'Transferindo arquivo oficial...',
            });
          }
        }
      }

      const blob = new Blob(chunks, {
        type: response.headers.get('content-type') || input.format.mimeType,
      });
      const blobUrl = URL.createObjectURL(blob);
      triggerBrowserAnchorDownload(blobUrl, verifiedFileName, false);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);

      callbacks.onUpdate({
        ...current,
        status: 'completed',
        loadedBytes: loaded,
        totalBytes: loaded,
        progressPercent: 100,
        message: 'Arquivo entregue ao navegador.',
      });

      if (callbacks.onCompleteHistory) {
        callbacks.onCompleteHistory({
          id,
          title: input.title,
          artist: input.artist,
          provider: input.provider,
          providerLabel: input.providerLabel,
          type: input.type,
          formatLabel: input.format.label,
          fileName: verifiedFileName,
          sizeBytes: loaded || verifiedSize,
          licenseName: input.licenseName,
          sourceUrl: input.sourceUrl,
          downloadedAt: new Date().toISOString(),
        });
      }
      return;
    }
  } catch {
    // CORS restricted or large file threshold hit: prompt explicit external open button
    callbacks.onUpdate({
      ...current,
      status: 'needs_external_open',
      message: 'CORS bloqueado pela fonte ou arquivo grande. Toque em "Abrir arquivo na fonte oficial".',
    });
  }
}

export function openExternalSourceDownload(
  download: ActiveDownload,
  callbacks: { onUpdate: (download: ActiveDownload) => void }
): void {
  triggerBrowserAnchorDownload(download.url, download.fileName, true);
  callbacks.onUpdate({
    ...download,
    status: 'external_opened',
    message: 'Arquivo aberto na fonte',
  });
}
