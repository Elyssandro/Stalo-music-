import type { DownloadVerificationResult } from '../../shared/types.ts';
import {
  isAllowlistedMediaHost,
  safeFetch,
  sanitizeFileName,
  validatePublicHttpUrl,
} from '../utils/security.ts';

const ALLOWED_MEDIA_MIME_PREFIXES = ['audio/', 'video/', 'application/octet-stream'];

export async function verifyAuthorizedDownload(params: {
  url: string;
  fileName?: string;
}): Promise<DownloadVerificationResult> {
  const fallbackName = sanitizeFileName(params.fileName || 'stalo-media');
  const validated = await validatePublicHttpUrl(params.url);

  if (!validated.ok || !validated.url) {
    return {
      available: false,
      fileName: fallbackName,
      error: validated.error || 'Endereço de download inválido.',
    };
  }

  if (!isAllowlistedMediaHost(validated.url.hostname)) {
    return {
      available: false,
      fileName: fallbackName,
      error:
        'Domínio não autorizado para verificação de download. Apenas fontes oficiais suportadas são permitidas.',
    };
  }

  try {
    // Follow up to 3 redirects manually, checking SSRF and host rules on each hop
    let currentUrl = validated.url.toString();
    let finalRes: Response | null = null;

    for (let hop = 0; hop < 4; hop += 1) {
      const res = await safeFetch(currentUrl, { method: 'HEAD', redirect: 'manual' }, 8000);
      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get('location');
        if (!location) {
          return {
            available: false,
            fileName: fallbackName,
            error: 'Redirecionamento incompleto retornado pelo provedor.',
          };
        }
        const nextUrl = new URL(location, currentUrl).toString();
        const nextCheck = await validatePublicHttpUrl(nextUrl);
        if (!nextCheck.ok || !nextCheck.url) {
          return {
            available: false,
            fileName: fallbackName,
            error: 'Redirecionamento bloqueado por política de segurança.',
          };
        }
        currentUrl = nextCheck.url.toString();
        continue;
      }
      finalRes = res;
      break;
    }

    if (!finalRes) {
      return {
        available: false,
        fileName: fallbackName,
        error: 'Número máximo de redirecionamentos excedido ao verificar o arquivo.',
      };
    }

    if (!finalRes.ok) {
      return {
        available: false,
        fileName: fallbackName,
        error: `O arquivo oficial retornou indisponibilidade (HTTP ${finalRes.status}).`,
      };
    }

    const contentType = (finalRes.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    const isMedia =
      !contentType ||
      ALLOWED_MEDIA_MIME_PREFIXES.some((prefix) => contentType.startsWith(prefix));

    if (!isMedia) {
      return {
        available: false,
        fileName: fallbackName,
        error: `O endereço oficial retornou tipo incompatível (${contentType}) em vez de mídia.`,
      };
    }

    const lengthHeader = finalRes.headers.get('content-length');
    const contentLength = lengthHeader && /^\d+$/.test(lengthHeader) ? Number(lengthHeader) : undefined;
    const acceptRanges = (finalRes.headers.get('accept-ranges') || '').toLowerCase() === 'bytes';

    // Prefer original filename from Content-Disposition if safe, otherwise sanitized fallback
    let resolvedFileName = fallbackName;
    const disposition = finalRes.headers.get('content-disposition');
    const filenameMatch = disposition?.match(/filename\*?=(?:UTF-8''|")?([^";\r\n]+)/i);
    if (filenameMatch?.[1]) {
      try {
        resolvedFileName = sanitizeFileName(decodeURIComponent(filenameMatch[1].replace(/"/g, '')));
      } catch {
        resolvedFileName = sanitizeFileName(filenameMatch[1].replace(/"/g, ''));
      }
    }

    return {
      available: true,
      url: currentUrl,
      fileName: resolvedFileName,
      contentType: contentType || undefined,
      contentLength,
      acceptRanges,
    };
  } catch (err) {
    return {
      available: false,
      fileName: fallbackName,
      error:
        err instanceof Error && err.name === 'AbortError'
          ? 'Tempo limite excedido ao verificar a disponibilidade do arquivo.'
          : 'Não foi possível verificar o arquivo oficial neste momento.',
    };
  }
}
