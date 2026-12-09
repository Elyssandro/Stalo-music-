import type { IncomingMessage, ServerResponse } from 'node:http';
import { analyzeMediaLink } from '../server/services/linkAnalyzerService.ts';

interface VercelReq extends IncomingMessage {
  method?: string;
  body?: { url?: unknown };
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

  const rawUrl = typeof req.body?.url === 'string' ? req.body.url : '';
  if (!rawUrl.trim()) {
    res.status(400).json({
      valid: false,
      platform: 'unknown',
      platformLabel: 'Desconhecido',
      contentType: 'unknown',
      downloadable: false,
      formats: [],
      statusMessage: 'Cole um endereço válido para iniciar a análise.',
      errorCode: 'INVALID_URL',
    });
    return;
  }

  try {
    const analysis = await analyzeMediaLink(rawUrl);
    res.setHeader('Cache-Control', 'no-store');
    res.status(analysis.valid ? 200 : 400).json(analysis);
  } catch {
    res.status(500).json({
      valid: false,
      platform: 'unknown',
      platformLabel: 'Desconhecido',
      contentType: 'unknown',
      downloadable: false,
      formats: [],
      statusMessage: 'Falha interna ao analisar o endereço informado.',
      errorCode: 'NETWORK_ERROR',
    });
  }
}
