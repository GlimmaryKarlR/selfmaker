import {
  DEFAULT_PASSKEY,
  GAMMA,
  PI,
  fcos,
  fsin,
  fsqrt,
  quantumHash,
} from './quantumHasher.ts';

/** Kottman sphere-packing constant: sqrt(2) - 1 (QAM Proof 1) */
export const R_INFINITY = 0.41421356237309503;

export interface InstantiationPoint {
  zeroIndex: number;
  gamma: number;
  x: number;
  y: number;
  z: number;
  coherence: number;
  torusRadiusRho: number;
  torusDeviation: number;
  withinSpace6: boolean;
}

export interface QuantumTransformerModel {
  anchors: InstantiationPoint[];
  integritySeal: string;
  canonicalHash: string;
  weights: number[];
  rawStream: number[];
  binaryLength: number;
}

export function fromRiemannZero(
  a: number,
  zeroIndex = 0,
  gammaBasis: readonly number[] = GAMMA,
): InstantiationPoint {
  const rMajor = 4.0;
  let radial = rMajor;
  let z = 0.0;
  let logF = 0.0;

  for (let i = 0; i < gammaBasis.length; i++) {
    const g = gammaBasis[i];
    const phase = (PI * a) / g;
    const c = fcos(phase);
    if (i > 0) {
      const radius = 1.5 * Math.pow(0.4, i - 1);
      if (radius >= 1e-15) {
        radial += radius * c;
        z += radius * fsin(phase);
      }
    }
    const absC = Math.max(Math.abs(c), 1e-30);
    logF += 2.0 * Math.log(absC);
  }

  const thetaMain = (PI * a) / gammaBasis[0];
  const x = radial * fcos(thetaMain);
  const y = radial * fsin(thetaMain);
  const coherence = Math.exp(logF);
  const rho = fsqrt(x * x + y * y);
  const dev = fsqrt((rho - 4.0) * (rho - 4.0) + z * z);

  return {
    zeroIndex,
    gamma: a,
    x,
    y,
    z,
    coherence,
    torusRadiusRho: rho,
    torusDeviation: dev,
    withinSpace6: dev <= 2.5 + 1e-9,
  };
}

export function substantiate(
  binaryImage: Buffer | Uint8Array | string,
  rawStream: number[],
  zeros: readonly number[] = GAMMA,
  passkey: string = DEFAULT_PASSKEY,
): QuantumTransformerModel {
  const buf =
    typeof binaryImage === 'string'
      ? Buffer.from(binaryImage, 'utf8')
      : Buffer.from(binaryImage);

  const basis = zeros.length > 0 ? zeros : GAMMA;
  const anchors = basis.map((zero, idx) => fromRiemannZero(zero, idx, basis));

  for (const pt of anchors) {
    if (!pt.withinSpace6) {
      throw new Error(
        `Manifold boundary violation at zero #${pt.zeroIndex + 1} (${pt.gamma}): Instantiation point escaped Space 6 torus (dev=${pt.torusDeviation.toFixed(6)} > 2.5).`,
      );
    }
  }

  const weights = rawStream.map((val, idx) => {
    const anchor = anchors[idx % anchors.length];
    return val * R_INFINITY * (anchor.x + anchor.y + anchor.z);
  });

  const canonicalHash = quantumHash(buf, passkey);
  const integritySeal = `SEALED_NODES_${anchors.length}_LEN_${buf.length}_${canonicalHash.slice(0, 16)}`;

  return {
    anchors,
    integritySeal,
    canonicalHash,
    weights,
    rawStream,
    binaryLength: buf.length,
  };
}
