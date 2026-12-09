import type {
  DiscoverResponse,
  DownloadVerificationResult,
  LinkAnalysisResult,
  MediaFilter,
  ProviderId,
  ProviderInfo,
  SearchResponse,
} from '../../shared/types.ts';

export async function fetchProviders(): Promise<ProviderInfo[]> {
  const res = await fetch('/api/providers');
  if (!res.ok) {
    throw new Error('Não foi possível consultar o status dos provedores.');
  }
  const data = (await res.json()) as { providers?: ProviderInfo[] };
  return data.providers ?? [];
}

export async function fetchDiscoverFeed(type: MediaFilter = 'all'): Promise<DiscoverResponse> {
  const params = new URLSearchParams({ type });
  const res = await fetch(`/api/discover?${params.toString()}`);
  if (!res.ok) {
    throw new Error('Não foi possível carregar o catálogo inicial de mídias.');
  }
  return (await res.json()) as DiscoverResponse;
}

export async function searchMedia(params: {
  query: string;
  type: MediaFilter;
  sources: ProviderId[];
  limit?: number;
}): Promise<SearchResponse> {
  const searchParams = new URLSearchParams({
    q: params.query.trim(),
    type: params.type,
    sources: params.sources.join(','),
    limit: String(params.limit ?? 6),
  });
  const res = await fetch(`/api/search?${searchParams.toString()}`);
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Erro ao executar a pesquisa multimídia.');
  }
  return data as SearchResponse;
}

export async function analyzeLink(url: string): Promise<LinkAnalysisResult> {
  const res = await fetch('/api/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  });
  const data = (await res.json()) as LinkAnalysisResult;
  return data;
}

export async function verifyDownloadUrl(
  url: string,
  fileName?: string
): Promise<DownloadVerificationResult> {
  const res = await fetch('/api/download/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url, fileName }),
  });
  return (await res.json()) as DownloadVerificationResult;
}
