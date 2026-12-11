import crypto from 'node:crypto';
import {
  TORUS_MAJOR_R,
  TORUS_MINOR_R,
  evaluateSpace4Point,
  integrateSpace5Lorenz,
} from './manifold.ts';
import {
  DEFAULT_PASSKEY,
  GAMMA,
  fsqrt,
  quantumHash,
} from './quantumHasher.ts';

export interface SpatialPoint {
  index: number;
  x: number;
  y: number;
  z: number;
  i: number;
}

export interface SpatialProjection {
  startHash: string;
  byteLength: number;
  pointCount: number;
  space6Verified: boolean;
  maxDeviation: number;
  points: SpatialPoint[];
}

export interface SpatialDecodeResult {
  bytes: Buffer;
  byteLength: number;
  computedHash: string;
  verified: boolean;
}

const QUANT_SCALE = 16384.0; // 2^14: exact IEEE-754 power-of-two grid inside Space 6 margin

function deriveChunkMask(
  startHash: string,
  passkey: string,
  index: number,
): { aParam: number; keyBytes: [number, number, number]; paritySalt: number } {
  const digest = crypto
    .createHash('sha256')
    .update(`${startHash}:${passkey}:${index}`)
    .digest();

  const u32 = digest.readUInt32LE(0);
  const aParam = GAMMA[index % GAMMA.length] + (u32 / 4294967295.0) * 120.0;
  return {
    aParam,
    keyBytes: [digest[4], digest[5], digest[6]],
    paritySalt: digest[7],
  };
}

function computeBaseCoordinate(
  startHash: string,
  passkey: string,
  index: number,
  lorenzTrajectory: { x: number; y: number; z: number }[],
): { bx: number; by: number; bz: number; bi: number; aParam: number; keyBytes: [number, number, number]; paritySalt: number } {
  const { aParam, keyBytes, paritySalt } = deriveChunkMask(startHash, passkey, index);
  const s4 = evaluateSpace4Point(aParam, index, GAMMA);
  const s5 = lorenzTrajectory[index % lorenzTrajectory.length];

  // Blend 92% Space 4 Riemann coordinate + 8% Space 5 Lorenz state, pulled slightly inside Space 6 (96% radial tube)
  // so quantized data displacements always remain strictly within (sqrt(X^2+Y^2)-4)^2 + Z^2 <= 2.5^2.
  const blendX = 0.92 * s4.x + 0.08 * s5.x;
  const blendY = 0.92 * s4.y + 0.08 * s5.y;
  const blendZ = 0.92 * s4.z + 0.08 * s5.z;

  const rho = fsqrt(blendX * blendX + blendY * blendY);
  const scaleRho = rho > 1e-12 ? (TORUS_MAJOR_R + 0.92 * (rho - TORUS_MAJOR_R)) / rho : 1.0;

  return {
    bx: blendX * scaleRho,
    by: blendY * scaleRho,
    bz: 0.92 * blendZ,
    bi: aParam + 0.01 * s4.logF,
    aParam,
    keyBytes,
    paritySalt,
  };
}

export type CompactSpatialTuple = [number, number, number, number, number];

function computeStartHash(buf: Buffer, passkey: string): string {
  const fileDigest = crypto.createHash('sha256').update(buf).digest();
  return quantumHash(fileDigest, passkey);
}

/**
 * Projects an arbitrary binary file into bounded Riemann Space 4/5/6 coordinates (index, X, Y, Z, i)
 * anchored to the file's canonical quantum start hash.
 */
export function encodeFileToRiemannSpace(
  data: Buffer | Uint8Array | string,
  passkey: string = DEFAULT_PASSKEY,
): SpatialProjection {
  const buf = typeof data === 'string' ? Buffer.from(data, 'utf8') : Buffer.from(data);
  const key = passkey.length > 0 ? passkey : DEFAULT_PASSKEY;
  const startHash = computeStartHash(buf, key);

  // Seed Space 5 Lorenz-63 continuation from the start-hash Space 4 anchor
  const seedDigest = crypto.createHash('sha256').update(`${startHash}:seed`).digest();
  const seedA = GAMMA[0] + (seedDigest.readUInt32LE(0) / 4294967295.0) * 80.0;
  const seedPoint = evaluateSpace4Point(seedA, 0, GAMMA);
  const lorenzTrajectory = integrateSpace5Lorenz(seedPoint, 64);

  const points: SpatialPoint[] = [];
  let maxDeviation = 0.0;
  let space6Verified = true;

  const chunkCount = Math.max(1, Math.ceil(buf.length / 3));

  for (let index = 0; index < chunkCount; index++) {
    const start = index * 3;
    const end = Math.min(buf.length, start + 3);
    const chunkLen = end - start; // 0 if empty file, else 1..3

    const b0 = chunkLen > 0 ? buf[start] : 0;
    const b1 = chunkLen > 1 ? buf[start + 1] : 0;
    const b2 = chunkLen > 2 ? buf[start + 2] : 0;

    const base = computeBaseCoordinate(startHash, key, index, lorenzTrajectory);

    const m0 = b0 ^ base.keyBytes[0];
    const m1 = b1 ^ base.keyBytes[1];
    const m2 = b2 ^ base.keyBytes[2];
    const parity = (m0 ^ m1 ^ m2 ^ base.paritySalt) & 0xff;

    const x = base.bx + m0 / QUANT_SCALE;
    const y = base.by + m1 / QUANT_SCALE;
    const z = base.bz + m2 / QUANT_SCALE;
    const iCoord = base.bi + ((chunkLen << 8) | parity) / QUANT_SCALE;

    const rho = fsqrt(x * x + y * y);
    const dev = fsqrt((rho - TORUS_MAJOR_R) * (rho - TORUS_MAJOR_R) + z * z);
    if (dev > maxDeviation) maxDeviation = dev;
    if (dev > TORUS_MINOR_R + 1e-9) space6Verified = false;

    points.push({
      index,
      x,
      y,
      z,
      i: iCoord,
    });
  }

  return {
    startHash,
    byteLength: buf.length,
    pointCount: points.length,
    space6Verified,
    maxDeviation,
    points,
  };
}

function normalizeSpatialPoint(raw: SpatialPoint | CompactSpatialTuple): SpatialPoint {
  if (Array.isArray(raw)) {
    return {
      index: Number(raw[0]),
      x: Number(raw[1]),
      y: Number(raw[2]),
      z: Number(raw[3]),
      i: Number(raw[4]),
    };
  }
  return {
    index: Number(raw.index),
    x: Number(raw.x),
    y: Number(raw.y),
    z: Number(raw.z),
    i: Number(raw.i),
  };
}

/**
 * Hash Decoder: reconstructs the exact original file bytes from (startHash, points, passkey)
 * by inverting the Riemann Space 4/5/6 projection and verifying the canonical quantum hash.
 */
export function decodeRiemannSpaceToFile(
  startHash: string,
  rawPoints: (SpatialPoint | CompactSpatialTuple)[],
  passkey: string = DEFAULT_PASSKEY,
): SpatialDecodeResult {
  const cleanHash = startHash.trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(cleanHash)) {
    throw new Error('Start hash must be a valid 64-character hex quantum hash.');
  }
  if (!Array.isArray(rawPoints) || rawPoints.length === 0) {
    throw new Error('At least one projected (index, X, Y, Z, i) point is required.');
  }

  const key = passkey.length > 0 ? passkey : DEFAULT_PASSKEY;

  const seedDigest = crypto.createHash('sha256').update(`${cleanHash}:seed`).digest();
  const seedA = GAMMA[0] + (seedDigest.readUInt32LE(0) / 4294967295.0) * 80.0;
  const seedPoint = evaluateSpace4Point(seedA, 0, GAMMA);
  const lorenzTrajectory = integrateSpace5Lorenz(seedPoint, 64);

  const normalized = rawPoints.map(normalizeSpatialPoint);
  const sorted = normalized.sort((a, b) => a.index - b.index);
  const chunks: number[] = [];

  for (let expectedIdx = 0; expectedIdx < sorted.length; expectedIdx++) {
    const pt = sorted[expectedIdx];
    if (pt.index !== expectedIdx) {
      throw new Error(`Missing or out-of-sequence point index: expected ${expectedIdx}, got ${pt.index}.`);
    }

    const base = computeBaseCoordinate(cleanHash, key, pt.index, lorenzTrajectory);

    const m0 = Math.round((pt.x - base.bx) * QUANT_SCALE);
    const m1 = Math.round((pt.y - base.by) * QUANT_SCALE);
    const m2 = Math.round((pt.z - base.bz) * QUANT_SCALE);
    const iEncoded = Math.round((pt.i - base.bi) * QUANT_SCALE);

    const chunkLen = (iEncoded >> 8) & 0x03;
    const parity = iEncoded & 0xff;

    if (
      m0 < 0 || m0 > 255 ||
      m1 < 0 || m1 > 255 ||
      m2 < 0 || m2 > 255 ||
      chunkLen > 3
    ) {
      throw new Error(`Coordinate decoding out of range at point #${pt.index}. Check start hash or passkey.`);
    }

    const expectedParity = (m0 ^ m1 ^ m2 ^ base.paritySalt) & 0xff;
    if (parity !== expectedParity) {
      throw new Error(`Parity mismatch at point #${pt.index}. Coordinate or start hash was altered.`);
    }

    const b0 = m0 ^ base.keyBytes[0];
    const b1 = m1 ^ base.keyBytes[1];
    const b2 = m2 ^ base.keyBytes[2];

    if (chunkLen >= 1) chunks.push(b0);
    if (chunkLen >= 2) chunks.push(b1);
    if (chunkLen >= 3) chunks.push(b2);
  }

  const bytes = Buffer.from(chunks);
  const computedHash = computeStartHash(bytes, key);
  const verified = computedHash === cleanHash;

  return {
    bytes,
    byteLength: bytes.length,
    computedHash,
    verified,
  };
}
