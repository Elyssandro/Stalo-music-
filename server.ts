import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { MediaFilter } from './shared/types.ts';
import { verifyAuthorizedDownload } from './server/services/downloadVerifierService.ts';
import { analyzeMediaLink } from './server/services/linkAnalyzerService.ts';
import { getProviderRegistry } from './server/services/providerRegistry.ts';
import { runDiscoverFeed, runMultimediaSearch } from './server/services/searchService.ts';
import { parseProviderIds } from './server/utils/security.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  // Health & Provider status
  app.get('/api/providers', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ providers: getProviderRegistry() });
  });

  // Live discovery feed (real open-source & configured providers)
  app.get('/api/discover', async (req, res) => {
    const rawType = typeof req.query.type === 'string' ? req.query.type : 'all';
    const type: MediaFilter = rawType === 'audio' || rawType === 'video' ? rawType : 'all';

    try {
      const result = await runDiscoverFeed(type);
      res.setHeader('Cache-Control', 'public, max-age=60');
      res.json(result);
    } catch {
      res.status(500).json({ error: 'Não foi possível carregar o acervo inicial.' });
    }
  });

  // Unified multimedia search across selected providers
  app.get('/api/search', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!q) {
      res.status(400).json({ error: 'Informe um termo para pesquisar músicas, artistas ou vídeos.' });
      return;
    }

    const rawType = typeof req.query.type === 'string' ? req.query.type : 'all';
    const type: MediaFilter = rawType === 'audio' || rawType === 'video' ? rawType : 'all';
    const sources = parseProviderIds(typeof req.query.sources === 'string' ? req.query.sources : undefined);
    const parsedLimit = Number(req.query.limit);
    const limitPerProvider = Number.isFinite(parsedLimit) && parsedLimit > 0 ? Math.min(parsedLimit, 15) : 6;

    try {
      const result = await runMultimediaSearch({ query: q, type, sources, limitPerProvider });
      res.setHeader('Cache-Control', 'public, max-age=30');
      res.json(result);
    } catch {
      res.status(500).json({ error: 'Erro interno ao consultar os provedores de mídia.' });
    }
  });

  // URL Link Analyzer
  app.post('/api/analyze', async (req, res) => {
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
      const result = await analyzeMediaLink(rawUrl);
      res.setHeader('Cache-Control', 'no-store');
      res.status(result.valid ? 200 : 400).json(result);
    } catch {
      res.status(500).json({
        valid: false,
        platform: 'unknown',
        platformLabel: 'Desconhecido',
        contentType: 'unknown',
        downloadable: false,
        formats: [],
        statusMessage: 'Erro interno ao analisar o link fornecido.',
        errorCode: 'NETWORK_ERROR',
      });
    }
  });

  // Official download availability verifier (HEAD only — never proxies large media payloads)
  app.post('/api/download/verify', async (req, res) => {
    const url = typeof req.body?.url === 'string' ? req.body.url : '';
    const fileName = typeof req.body?.fileName === 'string' ? req.body.fileName : undefined;

    if (!url.trim()) {
      res.status(400).json({
        available: false,
        fileName: 'stalo-media',
        error: 'URL do arquivo não informada.',
      });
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
        error: 'Falha ao verificar a disponibilidade do arquivo.',
      });
    }
  });

  // Mount Vite middleware in development, or static dist in production
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');
  const httpServer = http.createServer(app);

  if (!isProd || !fs.existsSync(distDir)) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: { server: httpServer },
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`STALO MUSIC server listening on http://localhost:${PORT}`);
  });
}

startServer();
