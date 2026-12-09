import dns from 'node:dns/promises';
import net from 'node:net';
import type { ProviderId } from '../../shared/types.ts';

const ALLOWED_DOWNLOAD_HOST_SUFFIXES: string[] = [
  'archive.org',
  'jamendo.com',
  'pexels.com',
  'pixabay.com',
  'soundcloud.com',
  'sndcdn.com',
];

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata.google.internal',
  'metadata',
  '0.0.0.0',
  '::1',
]);

export function isPrivateOrReservedIp(ip: string): boolean {
  const normalized = ip.replace(/^::ffff:/i, '');
  if (net.isIPv4(normalized)) {
    const parts = normalized.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 127) return true; // 127.0.0.0/8 loopback
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
    if (a >= 224) return true; // multicast & reserved
    return false;
  }

  if (net.isIPv6(normalized)) {
    const lower = normalized.toLowerCase();
    if (lower === '::' || lower === '::1') return true;
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true; // ULA fc00::/7
    if (lower.startsWith('fe8') || lower.startsWith('fe9') || lower.startsWith('fea') || lower.startsWith('feb')) {
      return true; // link-local fe80::/10
    }
    if (lower.startsWith('ff')) return true; // multicast
    return false;
  }

  return true;
}

export interface ValidatedUrlResult {
  ok: boolean;
  url?: URL;
  error?: string;
  code?: 'INVALID_URL' | 'BLOCKED_HOST';
}

export async function validatePublicHttpUrl(rawUrl: string): Promise<ValidatedUrlResult> {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2048) {
    return {
      ok: false,
      error: 'Informe uma URL válida com até 2048 caracteres.',
      code: 'INVALID_URL',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      ok: false,
      error: 'Formato de endereço inválido. Use um link completo começando com https://.',
      code: 'INVALID_URL',
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      ok: false,
      error: 'Apenas endereços HTTP ou HTTPS são aceitos.',
      code: 'INVALID_URL',
    };
  }

  if (parsed.username || parsed.password) {
    return {
      ok: false,
      error: 'Endereços com credenciais embutidas não são permitidos.',
      code: 'BLOCKED_HOST',
    };
  }

  const host = parsed.hostname.toLowerCase();
  if (
    BLOCKED_HOSTNAMES.has(host) ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localhost')
  ) {
    return {
      ok: false,
      error: 'Endereços locais ou internos não são permitidos por segurança.',
      code: 'BLOCKED_HOST',
    };
  }

  if (net.isIP(host)) {
    if (isPrivateOrReservedIp(host)) {
      return {
        ok: false,
        error: 'Endereços IP privados ou reservados não são permitidos.',
        code: 'BLOCKED_HOST',
      };
    }
    return { ok: true, url: parsed };
  }

  try {
    const records = await dns.lookup(host, { all: true });
    if (!records.length) {
      return {
        ok: false,
        error: 'Não foi possível resolver o domínio informado.',
        code: 'INVALID_URL',
      };
    }
    for (const rec of records) {
      if (isPrivateOrReservedIp(rec.address)) {
        return {
          ok: false,
          error: 'O domínio informado resolve para um endereço interno bloqueado.',
          code: 'BLOCKED_HOST',
        };
      }
    }
  } catch {
    return {
      ok: false,
      error: 'Domínio não encontrado ou inacessível no momento.',
      code: 'INVALID_URL',
    };
  }

  return { ok: true, url: parsed };
}

export function isAllowlistedMediaHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return ALLOWED_DOWNLOAD_HOST_SUFFIXES.some(
    (suffix) => lower === suffix || lower.endsWith(`.${suffix}`)
  );
}

export function sanitizeText(input: unknown, maxLength = 300): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export function sanitizeFileName(rawName: string, fallbackExt = ''): string {
  const cleaned = rawName
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 140);

  const base = cleaned || 'stalo-media';
  if (fallbackExt) {
    const ext = fallbackExt.replace(/^\./, '').toLowerCase().replace(/[^a-z0-9]/g, '');
    if (ext && !base.toLowerCase().endsWith(`.${ext}`)) {
      return `${base}.${ext}`;
    }
  }
  return base;
}

export function safeExternalUrl(raw?: string | null): string | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export const ALL_PROVIDER_IDS: ProviderId[] = [
  'internet_archive',
  'jamendo',
  'pexels',
  'pixabay',
  'soundcloud',
  'youtube',
  'spotify',
];

export function parseProviderIds(raw?: string): ProviderId[] {
  if (!raw) return [...ALL_PROVIDER_IDS];
  const requested = raw
    .split(',')
    .map((s) => s.trim())
    .filter((s): s is ProviderId => ALL_PROVIDER_IDS.includes(s as ProviderId));
  return requested.length > 0 ? Array.from(new Set(requested)) : [...ALL_PROVIDER_IDS];
}

export async function safeFetch(
  url: string,
  init: RequestInit = {},
  timeoutMs = 9000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        'User-Agent': 'STALO-MUSIC/1.0 (+https://stalomusic.app)',
        ...init.headers,
      },
    });
  } finally {
    clearTimeout(timer);
  }
}
