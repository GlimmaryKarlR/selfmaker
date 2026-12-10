import fs from 'node:fs';
import path from 'node:path';
import { GAMMA } from './quantumHasher.ts';

let cachedZeros: Float64Array | null = null;

export function loadRiemannZeros(): Float64Array {
  if (cachedZeros) return cachedZeros;

  const csvPath = path.resolve(process.cwd(), 'first100000.csv');
  if (!fs.existsSync(csvPath)) {
    cachedZeros = Float64Array.from(GAMMA);
    return cachedZeros;
  }

  const raw = fs.readFileSync(csvPath, 'utf8');
  const lines = raw.split(/\r?\n/);
  const parsed: number[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const val = Number.parseFloat(trimmed);
    if (Number.isFinite(val)) {
      parsed.push(val);
    }
  }

  cachedZeros = Float64Array.from(parsed);
  return cachedZeros;
}

export function getZerosSlice(offset: number, limit: number): {
  total: number;
  offset: number;
  limit: number;
  zeros: { index: number; value: number }[];
} {
  const all = loadRiemannZeros();
  const safeOffset = Math.max(0, Math.min(offset, all.length));
  const safeLimit = Math.max(1, Math.min(limit, 500));
  const end = Math.min(all.length, safeOffset + safeLimit);
  const zeros: { index: number; value: number }[] = [];
  for (let i = safeOffset; i < end; i++) {
    zeros.push({ index: i + 1, value: all[i] });
  }
  return {
    total: all.length,
    offset: safeOffset,
    limit: safeLimit,
    zeros,
  };
}
