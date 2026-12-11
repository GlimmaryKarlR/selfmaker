import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { DEFAULT_PASSKEY, GAMMA, quantumHashDetailed } from './src/core/quantumHasher.ts';
import { fromRiemannZero, R_INFINITY, substantiate } from './src/core/quantumTransformer.ts';
import { getZerosSlice, loadRiemannZeros } from './src/core/riemannZeros.ts';
import {
  decodeRiemannSpaceToFile,
  encodeFileToRiemannSpace,
  type CompactSpatialTuple,
  type SpatialPoint,
} from './src/core/spatialCodec.ts';
import { compileTokensAndAttention } from './src/core/tokenizer.ts';

const PORT = 3000;
const HOST = '0.0.0.0';

function detectFileKind(bytes: Buffer): { mime: string; isText: boolean } {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mime: 'image/jpeg', isText: false };
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return { mime: 'image/png', isText: false };
  }
  if (bytes.length >= 6 && bytes.subarray(0, 4).toString('ascii') === 'GIF8') {
    return { mime: 'image/gif', isText: false };
  }
  if (
    bytes.length >= 12 &&
    bytes.subarray(0, 4).toString('ascii') === 'RIFF' &&
    bytes.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mime: 'image/webp', isText: false };
  }
  if (bytes.length >= 4 && bytes.subarray(0, 4).toString('ascii') === '%PDF') {
    return { mime: 'application/pdf', isText: false };
  }
  // Check if sample is valid printable UTF-8 text
  const sample = bytes.subarray(0, Math.min(bytes.length, 4096));
  let nonText = 0;
  for (let idx = 0; idx < sample.length; idx++) {
    const b = sample[idx];
    if (b === 0 || (b < 0x20 && b !== 0x09 && b !== 0x0a && b !== 0x0d)) {
      nonText++;
    }
  }
  if (nonText === 0) {
    return { mime: 'text/plain; charset=utf-8', isText: true };
  }
  return { mime: 'application/octet-stream', isText: false };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '128mb' }));

  const allZeros = loadRiemannZeros();

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      zerosLoaded: allZeros.length,
      canonicalGammaCount: GAMMA.length,
      rInfinity: R_INFINITY,
    });
  });

  const candidateModelPaths = [
    path.resolve(process.cwd(), 'model.rs'),
    path.resolve(import.meta.dirname, 'model.rs'),
  ];
  const readModelSource = () => {
    for (const candidate of candidateModelPaths) {
      if (fs.existsSync(candidate)) {
        return fs.readFileSync(candidate, 'utf8');
      }
    }
    return '';
  };

  app.get('/api/download/model.rs', (_req, res) => {
    const rustSource = readModelSource();
    if (!rustSource) {
      res.status(404).send('model.rs not found');
      return;
    }
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="model.rs"');
    res.setHeader('Cache-Control', 'no-store');
    res.send(rustSource);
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

  app.post('/api/compile-tokens', (req, res) => {
    try {
      const body = req.body ?? {};
      const input =
        typeof body.rawInput === 'string' || Array.isArray(body.rawInput)
          ? body.rawInput
          : [0.12, -0.45, 0.88, 1.02, -0.33, 0.67];
      const result = compileTokensAndAttention(input);
      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Token compilation failed';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/substantiate', (req, res) => {
    try {
      const body = req.body ?? {};
      let rawInput: number[] | string;
      if (typeof body.rawInput === 'string' && body.rawInput.trim().length > 0) {
        rawInput = body.rawInput;
      } else {
        const rawStreamInput = Array.isArray(body.rawStream)
          ? body.rawStream
          : [0.12, -0.45, 0.88, 1.02, -0.33, 0.67];
        const parsed = rawStreamInput
          .map((n: unknown) => Number(n))
          .filter((n: number) => Number.isFinite(n));
        if (parsed.length === 0) {
          res.status(400).json({ error: 'rawStream must contain at least one finite number.' });
          return;
        }
        rawInput = parsed;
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
          : readModelSource();
      const passkey =
        typeof body.passkey === 'string' && body.passkey.length > 0
          ? body.passkey
          : DEFAULT_PASSKEY;

      const model = substantiate(binaryPayload, rawInput, zeros, passkey);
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

  app.post('/api/space/encode', (req, res) => {
    try {
      const body = req.body ?? {};
      const passkey =
        typeof body.passkey === 'string' && body.passkey.length > 0
          ? body.passkey
          : DEFAULT_PASSKEY;

      let fileBuf: Buffer;
      if (typeof body.base64Data === 'string') {
        fileBuf = Buffer.from(body.base64Data, 'base64');
      } else if (typeof body.textData === 'string') {
        fileBuf = Buffer.from(body.textData, 'utf8');
      } else {
        res.status(400).json({ error: 'Provide base64Data or textData to project into Riemann Space.' });
        return;
      }

      const t0 = performance.now();
      const projection = encodeFileToRiemannSpace(fileBuf, passkey);
      const elapsedMs = Math.round(performance.now() - t0);
      res.json({
        filename: typeof body.filename === 'string' && body.filename.trim() ? body.filename.trim() : 'payload.bin',
        elapsedMs,
        ...projection,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Projection failed';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/space/decode', (req, res) => {
    try {
      const body = req.body ?? {};
      const startHash = typeof body.startHash === 'string' ? body.startHash : '';
      const passkey =
        typeof body.passkey === 'string' && body.passkey.length > 0
          ? body.passkey
          : DEFAULT_PASSKEY;
      const points = Array.isArray(body.points)
        ? (body.points as (SpatialPoint | CompactSpatialTuple)[])
        : [];

      const t0 = performance.now();
      const decoded = decodeRiemannSpaceToFile(startHash, points, passkey);
      const elapsedMs = Math.round(performance.now() - t0);
      const { mime, isText } = detectFileKind(decoded.bytes);
      const utf8Preview = isText ? decoded.bytes.subarray(0, 2048).toString('utf8') : '';
      const hexPreview = Array.from(decoded.bytes.subarray(0, 32))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join(' ');
      res.json({
        byteLength: decoded.byteLength,
        computedHash: decoded.computedHash,
        verified: decoded.verified,
        detectedMime: mime,
        isText,
        elapsedMs,
        base64Data: decoded.bytes.toString('base64'),
        utf8Preview,
        hexPreview,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Decoding failed';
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
