import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { DEFAULT_PASSKEY, GAMMA, quantumHashDetailed } from './src/core/quantumHasher.ts';
import { fromRiemannZero, R_INFINITY, substantiate } from './src/core/quantumTransformer.ts';
import { getZerosSlice, loadRiemannZeros } from './src/core/riemannZeros.ts';

const PORT = 3000;
const HOST = '0.0.0.0';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Pre-warm Riemann zeros CSV cache
  const allZeros = loadRiemannZeros();

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      zerosLoaded: allZeros.length,
      canonicalGammaCount: GAMMA.length,
      rInfinity: R_INFINITY,
    });
  });

  app.get('/api/zeros', (req, res) => {
    const offset = Number.parseInt(String(req.query.offset ?? '0'), 10) || 0;
    const limit = Number.parseInt(String(req.query.limit ?? '100'), 10) || 100;
    const slice = getZerosSlice(offset, limit);
    res.json({
      ...slice,
      canonicalGamma: GAMMA,
    });
  });

  app.get('/api/anchor', (req, res) => {
    const rawZero = Number.parseFloat(String(req.query.zero ?? GAMMA[0]));
    if (!Number.isFinite(rawZero)) {
      res.status(400).json({ error: 'Invalid Riemann zero value.' });
      return;
    }
    const index = Number.parseInt(String(req.query.index ?? '0'), 10) || 0;
    const point = fromRiemannZero(rawZero, index, GAMMA);
    res.json(point);
  });

  app.post('/api/substantiate', (req, res) => {
    try {
      const body = req.body ?? {};
      const rawStreamInput = Array.isArray(body.rawStream)
        ? body.rawStream
        : [0.12, -0.45, 0.88, 1.02, -0.33, 0.67];
      const rawStream = rawStreamInput
        .map((n: unknown) => Number(n))
        .filter((n: number) => Number.isFinite(n));

      if (rawStream.length === 0) {
        res.status(400).json({ error: 'rawStream must contain at least one finite number.' });
        return;
      }

      const zeroMode = body.zeroSource === 'csv' ? 'csv' : 'canonical';
      let zeros: number[] = [...GAMMA];
      if (zeroMode === 'csv') {
        const count = Math.max(1, Math.min(Number(body.csvCount) || 16, 256));
        const offset = Math.max(0, Math.min(Number(body.csvOffset) || 0, allZeros.length - 1));
        zeros = Array.from(allZeros.subarray(offset, Math.min(allZeros.length, offset + count)));
      }

      const binaryPayload =
        typeof body.binaryPayload === 'string'
          ? body.binaryPayload
          : 'selfmaker_runtime_image';
      const passkey =
        typeof body.passkey === 'string' && body.passkey.length > 0
          ? body.passkey
          : DEFAULT_PASSKEY;

      const model = substantiate(binaryPayload, rawStream, zeros, passkey);
      res.json(model);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Substantiation failed';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/quantum-hash', (req, res) => {
    try {
      const body = req.body ?? {};
      const input = typeof body.input === 'string' ? body.input : '';
      const encoding = body.encoding === 'hex' ? 'hex' : 'utf8';
      const passkey =
        typeof body.passkey === 'string' && body.passkey.length > 0
          ? body.passkey
          : DEFAULT_PASSKEY;

      let binaryBuf: Buffer;
      if (encoding === 'hex') {
        const cleaned = input.replace(/\s+/g, '');
        if (!/^[0-9a-fA-F]*$/.test(cleaned) || cleaned.length % 2 !== 0) {
          res.status(400).json({ error: 'Invalid hexadecimal input string.' });
          return;
        }
        binaryBuf = Buffer.from(cleaned, 'hex');
      } else {
        binaryBuf = Buffer.from(input, 'utf8');
      }

      const result = quantumHashDetailed(binaryBuf, passkey);
      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Hashing failed';
      res.status(400).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`SelfMaker server listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
