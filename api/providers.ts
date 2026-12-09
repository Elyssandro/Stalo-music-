import type { IncomingMessage, ServerResponse } from 'node:http';
import { getProviderRegistry } from '../server/services/providerRegistry.ts';

interface VercelReq extends IncomingMessage {
  method?: string;
}

interface VercelRes extends ServerResponse {
  status(code: number): VercelRes;
  json(body: unknown): void;
}

export default function handler(req: VercelReq, res: VercelRes): void {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Método não permitido. Use GET.' });
    return;
  }

  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ providers: getProviderRegistry() });
}
