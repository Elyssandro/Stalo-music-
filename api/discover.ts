import type { IncomingMessage, ServerResponse } from 'node:http';
import type { MediaFilter } from '../shared/types.ts';
import { runDiscoverFeed } from '../server/services/searchService.ts';

interface VercelReq extends IncomingMessage {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
}

interface VercelRes extends ServerResponse {
  status(code: number): VercelRes;
  json(body: unknown): void;
}

export default async function handler(req: VercelReq, res: VercelRes): Promise<void> {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Método não permitido. Use GET.' });
    return;
  }

  const rawType = Array.isArray(req.query?.type) ? req.query?.type[0] : req.query?.type;
  const type: MediaFilter = rawType === 'audio' || rawType === 'video' ? rawType : 'all';

  try {
    const result = await runDiscoverFeed(type);
    res.setHeader('Cache-Control', 's-maxage=120, stale-while-revalidate=300');
    res.status(200).json(result);
  } catch {
    res.status(500).json({ error: 'Não foi possível carregar o catálogo de descoberta.' });
  }
}
