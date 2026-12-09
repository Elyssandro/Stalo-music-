import type { IncomingMessage, ServerResponse } from 'node:http';
import { verifyAuthorizedDownload } from '../../server/services/downloadVerifierService.ts';

interface VercelReq extends IncomingMessage {
  method?: string;
  body?: { url?: unknown; fileName?: unknown };
}

interface VercelRes extends ServerResponse {
  status(code: number): VercelRes;
  json(body: unknown): void;
}

export default async function handler(req: VercelReq, res: VercelRes): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Método não permitido. Use POST.' });
    return;
  }

  const url = typeof req.body?.url === 'string' ? req.body.url : '';
  const fileName = typeof req.body?.fileName === 'string' ? req.body.fileName : undefined;

  if (!url.trim()) {
    res.status(400).json({ available: false, fileName: 'stalo-media', error: 'URL de download ausente.' });
    return;
  }

  try {
    const result = await verifyAuthorizedDownload({ url, fileName });
    res.setHeader('Cache-Control', 'no-store');
    res.status(result.available ? 200 : 422).json(result);
  } catch {
    res.status(500).json({
      available: false,
      fileName: fileName || 'stalo-media',
      error: 'Falha interna ao verificar a disponibilidade do arquivo.',
    });
  }
}
