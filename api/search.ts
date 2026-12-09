import type { IncomingMessage, ServerResponse } from 'node:http';
import type { MediaFilter } from '../shared/types.ts';
import { runMultimediaSearch } from '../server/services/searchService.ts';
import { parseProviderIds } from '../server/utils/security.ts';

interface VercelReq extends IncomingMessage {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
}

interface VercelRes extends ServerResponse {
  status(code: number): VercelRes;
  json(body: unknown): void;
}

function getParam(query: VercelReq['query'], key: string): string {
  const val = query?.[key];
  if (Array.isArray(val)) return val[0] ?? '';
  return typeof val === 'string' ? val : '';
}

export default async function handler(req: VercelReq, res: VercelRes): Promise<void> {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Método não permitido. Use GET.' });
    return;
  }

  const q = getParam(req.query, 'q').trim();
  if (!q) {
    res.status(400).json({ error: 'Informe um termo de busca no parâmetro q.' });
    return;
  }

  const rawType = getParam(req.query, 'type');
  const type: MediaFilter = rawType === 'audio' || rawType === 'video' ? rawType : 'all';
  const sources = parseProviderIds(getParam(req.query, 'sources'));
  const rawLimit = Number(getParam(req.query, 'limit'));
  const limitPerProvider = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 15) : 6;

  try {
    const result = await runMultimediaSearch({ query: q, type, sources, limitPerProvider });
    res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=120');
    res.status(200).json(result);
  } catch {
    res.status(500).json({ error: 'Erro interno ao consultar os provedores de mídia.' });
  }
}
