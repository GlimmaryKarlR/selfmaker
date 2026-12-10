import { PI, fcos, fexp, fsin, fsqrt } from './quantumHasher.ts';

export type SchemaType = 'StructureTypeA' | 'StructureTypeB' | 'ScalarStream';

export interface CompiledToken {
  index: number;
  schema: SchemaType;
  t: number;
  hilbertState: number[];
  eigenvalues?: [number, number, number];
  thetaA?: number;
}

export interface QuantumAttentionOutput {
  tokens: CompiledToken[];
  attentionMatrix: number[][];
  outputStates: number[][];
  densityPurity: number;
  smeControlLambda: number;
}

/**
 * Deterministic 3x3 symmetric Jacobi eigenvalue solver for Structure Type A metric tensor g_ij.
 */
export function jacobiEigenvalues3x3(matrix: number[][]): [number, number, number] {
  const a = matrix.map((row) => [...row]);

  for (let iter = 0; iter < 50; iter++) {
    let maxOff = 0.0;
    let p = 0;
    let q = 1;
    for (let i = 0; i < 3; i++) {
      for (let j = i + 1; j < 3; j++) {
        const val = Math.abs(a[i][j]);
        if (val > maxOff) {
          maxOff = val;
          p = i;
          q = j;
        }
      }
    }
    if (maxOff < 1e-15) break;

    const theta = (a[q][q] - a[p][p]) / (2.0 * a[p][q]);
    const sign = theta >= 0.0 ? 1.0 : -1.0;
    const t = sign / (Math.abs(theta) + fsqrt(1.0 + theta * theta));
    const c = 1.0 / fsqrt(1.0 + t * t);
    const s = t * c;

    for (let k = 0; k < 3; k++) {
      const akp = a[k][p];
      const akq = a[k][q];
      a[k][p] = c * akp - s * akq;
      a[k][q] = s * akp + c * akq;
    }
    for (let k = 0; k < 3; k++) {
      const apk = a[p][k];
      const aqk = a[q][k];
      a[p][k] = c * apk - s * aqk;
      a[q][k] = s * apk + c * aqk;
    }
  }

  return [a[0][0], a[1][1], a[2][2]];
}

function normalizeState(vec: number[]): number[] {
  let normSq = 0.0;
  for (const v of vec) normSq += v * v;
  const norm = fsqrt(normSq);
  if (norm < 1e-15) {
    const out = new Array<number>(vec.length).fill(0.0);
    if (out.length > 0) out[0] = 1.0;
    return out;
  }
  return vec.map((v) => v / norm);
}

/**
 * Parses a Structure Type A line: (t; bgn; bid; bV; bC; bv1..bv8)
 * Centroid bC and vertices bv1..bv8 are comma-separated triples x,y,z.
 */
export function parseStructureTypeA(line: string, index: number): CompiledToken | null {
  const clean = line.trim().replace(/^\(/, '').replace(/\)$/, '');
  const parts = clean.split(';').map((s) => s.trim());
  if (parts.length < 13) return null;

  const parseTriple = (s: string): [number, number, number] | null => {
    const nums = s.split(/[,\s]+/).map((x) => Number.parseFloat(x));
    if (nums.length < 3 || nums.some((n) => !Number.isFinite(n))) return null;
    return [nums[0], nums[1], nums[2]];
  };

  const t = Number.parseFloat(parts[0]);
  const bgn = Number.parseFloat(parts[1]);
  const bV = Number.parseFloat(parts[3]);
  const centroid = parseTriple(parts[4]);
  if (!Number.isFinite(t) || !Number.isFinite(bgn) || !Number.isFinite(bV) || !centroid) {
    return null;
  }

  const vertices: [number, number, number][] = [];
  for (let k = 0; k < 8; k++) {
    const v = parseTriple(parts[5 + k]);
    if (!v) return null;
    vertices.push(v);
  }

  const safeVol = Math.abs(bV) > 1e-12 ? bV : 1.0;
  const g: number[][] = [
    [0.0, 0.0, 0.0],
    [0.0, 0.0, 0.0],
    [0.0, 0.0, 0.0],
  ];

  for (const v of vertices) {
    const d = [v[0] - centroid[0], v[1] - centroid[1], v[2] - centroid[2]];
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        g[i][j] += (d[i] * d[j]) / safeVol;
      }
    }
  }

  const eig = jacobiEigenvalues3x3(g);
  const absEig: [number, number, number] = [
    Math.abs(eig[0]),
    Math.abs(eig[1]),
    Math.abs(eig[2]),
  ];
  const eigSum = Math.max(absEig[0] + absEig[1] + absEig[2], 1e-15);

  const bV0 = 1.0;
  const thetaA = PI * (1.0 - fexp(-Math.abs(bV) / bV0));
  const cosT = fcos(thetaA);
  const sinT = fsin(thetaA);
  const bgnSign = bgn === 2 ? -1.0 : 1.0;

  const state = normalizeState([
    cosT * bgnSign,
    sinT * fsqrt(absEig[0] / eigSum),
    sinT * fsqrt(absEig[1] / eigSum),
    sinT * fsqrt(absEig[2] / eigSum),
  ]);

  return {
    index,
    schema: 'StructureTypeA',
    t,
    hilbertState: state,
    eigenvalues: eig,
    thetaA,
  };
}

/**
 * Parses a Structure Type B 12D vector: [t, x, y, z, R, G, B, Nx, Ny, Nz, d, theta]
 * Applies scaled rotation angles theta_k = (pi/2) * v_tilde_k and CNOT-coupled 4D Hilbert projection.
 */
export function parseStructureTypeB(
  values: number[],
  index: number,
  tMax = 1.0,
): CompiledToken | null {
  if (values.length !== 12 || values.some((v) => !Number.isFinite(v))) {
    return null;
  }

  let maxAbs = 1.0;
  for (let i = 1; i < 12; i++) {
    maxAbs = Math.max(maxAbs, Math.abs(values[i]));
  }

  const normalized = values.map((v, i) => {
    if (i === 0) return Math.max(-1.0, Math.min(1.0, v / Math.max(tMax, 1e-9)));
    return Math.max(-1.0, Math.min(1.0, v / maxAbs));
  });

  const thetas = normalized.map((v) => (PI * 0.5) * v);

  // Reduced 4-dimensional Hilbert state capturing R_y(theta_k) + CNOT_(k, k+1) coupling across the 12 angles
  const amps = [1.0, 0.0, 0.0, 0.0];
  for (let k = 0; k < 12; k++) {
    const c = fcos(thetas[k] * 0.5);
    const s = fsin(thetas[k] * 0.5);
    const i0 = k % 4;
    const i1 = (k + 1) % 4;
    const a0 = amps[i0];
    const a1 = amps[i1];
    amps[i0] = c * a0 - s * a1;
    amps[i1] = s * a0 + c * a1;
  }

  return {
    index,
    schema: 'StructureTypeB',
    t: values[0],
    hilbertState: normalizeState(amps),
  };
}

/**
 * Parses raw text lines (auto-detecting Structure Type A, Structure Type B, or scalar streams)
 * and runs Quantum Overlap Self-Attention + SME weak-measurement feedback stabilization.
 */
export function compileTokensAndAttention(
  rawLinesOrNumbers: string | number[],
): QuantumAttentionOutput {
  const tokens: CompiledToken[] = [];

  if (Array.isArray(rawLinesOrNumbers)) {
    if (rawLinesOrNumbers.length === 12) {
      const tokB = parseStructureTypeB(rawLinesOrNumbers, 0);
      if (tokB) tokens.push(tokB);
    }
    if (tokens.length === 0) {
      rawLinesOrNumbers.forEach((val, idx) => {
        const theta = (PI * 0.5) * Math.tanh(val);
        tokens.push({
          index: idx,
          schema: 'ScalarStream',
          t: idx,
          hilbertState: normalizeState([
            fcos(theta),
            fsin(theta),
            fcos(theta * 0.5) * 0.5,
            fsin(theta * 0.5) * 0.5,
          ]),
        });
      });
    }
  } else {
    const lines = rawLinesOrNumbers
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    lines.forEach((line, idx) => {
      if (line.includes(';')) {
        const tokA = parseStructureTypeA(line, idx);
        if (tokA) {
          tokens.push(tokA);
          return;
        }
      }
      const nums = line
        .replace(/^\[/, '')
        .replace(/\]$/, '')
        .split(/[,\s]+/)
        .map((s) => Number.parseFloat(s))
        .filter((n) => Number.isFinite(n));

      if (nums.length === 12) {
        const tokB = parseStructureTypeB(nums, idx);
        if (tokB) {
          tokens.push(tokB);
          return;
        }
      }

      for (const val of nums) {
        const theta = (PI * 0.5) * Math.tanh(val);
        tokens.push({
          index: tokens.length,
          schema: 'ScalarStream',
          t: tokens.length,
          hilbertState: normalizeState([
            fcos(theta),
            fsin(theta),
            fcos(theta * 0.5) * 0.5,
            fsin(theta * 0.5) * 0.5,
          ]),
        });
      }
    });
  }

  const m = tokens.length;
  if (m === 0) {
    return {
      tokens: [],
      attentionMatrix: [],
      outputStates: [],
      densityPurity: 1.0,
      smeControlLambda: 0.0,
    };
  }

  const dim = tokens[0].hilbertState.length;
  const gammaScale = 1.0 / fsqrt(Math.max(Math.log2(dim), 1.0));

  // Unitary Q, K, V projections
  const rotateState = (state: number[], angleOffset: number): number[] => {
    const out = [...state];
    const c = fcos(angleOffset);
    const s = fsin(angleOffset);
    for (let i = 0; i + 1 < out.length; i += 2) {
      const x = out[i];
      const y = out[i + 1];
      out[i] = c * x - s * y;
      out[i + 1] = s * x + c * y;
    }
    return normalizeState(out);
  };

  const queries = tokens.map((tok) => rotateState(tok.hilbertState, 0.31));
  const keys = tokens.map((tok) => rotateState(tok.hilbertState, -0.27));
  const values = tokens.map((tok) => rotateState(tok.hilbertState, 0.19));

  // Quantum transition overlap attention matrix A_ij = exp(gamma * |<Q_i|K_j>|^2) / Z_i
  const attentionMatrix: number[][] = [];
  const outputStates: number[][] = [];

  for (let i = 0; i < m; i++) {
    const rawWeights: number[] = [];
    let denom = 0.0;
    for (let j = 0; j < m; j++) {
      let inner = 0.0;
      for (let d = 0; d < dim; d++) {
        inner += queries[i][d] * keys[j][d];
      }
      const overlapSq = inner * inner;
      const w = fexp(Math.min(50.0, gammaScale * overlapSq));
      rawWeights.push(w);
      denom += w;
    }
    const row = rawWeights.map((w) => w / Math.max(denom, 1e-15));
    attentionMatrix.push(row);

    const outVec = new Array<number>(dim).fill(0.0);
    for (let j = 0; j < m; j++) {
      for (let d = 0; d < dim; d++) {
        outVec[d] += row[j] * values[j][d];
      }
    }
    outputStates.push(normalizeState(outVec));
  }

  // Average density purity Tr(rho^2) and SME closed-loop control parameter lambda_{t+dt}
  let puritySum = 0.0;
  for (let d = 0; d < dim; d++) {
    let meanAmp = 0.0;
    for (let i = 0; i < m; i++) {
      meanAmp += outputStates[i][d];
    }
    meanAmp /= m;
    puritySum += meanAmp * meanAmp;
  }
  const densityPurity = Math.min(1.0, Math.max(0.0, puritySum));
  const smeControlLambda = (1.0 - densityPurity) * PI * 0.5;

  return {
    tokens,
    attentionMatrix,
    outputStates,
    densityPurity,
    smeControlLambda,
  };
}
