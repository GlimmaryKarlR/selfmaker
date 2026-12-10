import {
  LORENZ_DT,
  R_INFINITY,
  evaluateSpace4Point,
  instantiateRiemannAnchor,
  instantiateRiemannAnchors,
  integrateSpace5Lorenz,
  type InstantiationPoint,
  type LorenzState,
} from './manifold.ts';
import { DEFAULT_PASSKEY, GAMMA, quantumHash } from './quantumHasher.ts';
import {
  compileTokensAndAttention,
  type QuantumAttentionOutput,
} from './tokenizer.ts';

export { R_INFINITY, instantiateRiemannAnchor as fromRiemannZero };
export type { InstantiationPoint, LorenzState };

export interface QuantumTransformerModel {
  anchors: InstantiationPoint[];
  lorenzContinuation: LorenzState[];
  attention: QuantumAttentionOutput;
  integritySeal: string;
  canonicalHash: string;
  weights: number[];
  rawStream: number[];
  binaryLength: number;
}

export function substantiate(
  binaryImage: Buffer | Uint8Array | string,
  rawInput: number[] | string,
  zeros: readonly number[] = GAMMA,
  passkey: string = DEFAULT_PASSKEY,
): QuantumTransformerModel {
  const buf =
    typeof binaryImage === 'string'
      ? Buffer.from(binaryImage, 'utf8')
      : Buffer.from(binaryImage);

  const basis = zeros.length > 0 ? zeros : GAMMA;
  const anchors = instantiateRiemannAnchors(basis, basis);

  for (const pt of anchors) {
    if (!pt.withinSpace6) {
      throw new Error(
        `Manifold boundary violation at zero #${pt.zeroIndex + 1} (${pt.gamma}): Instantiation point escaped Space 6 torus (dev=${pt.torusDeviation.toFixed(6)} > 2.5).`,
      );
    }
  }

  // Space 4 sweep endpoint a_end = 4 * (max_zero + 10) -> Space 5 Lorenz-63 continuation (space4.py -> space5.py)
  const maxZero = basis[basis.length - 1];
  const space4Endpoint = evaluateSpace4Point(4.0 * (maxZero + 10.0), basis.length - 1, basis);
  const lorenzContinuation = integrateSpace5Lorenz(space4Endpoint, 24, LORENZ_DT);

  // Compile raw data stream (Structure Type A, Type B, or scalar stream) + Quantum Self-Attention
  const attention = compileTokensAndAttention(rawInput);

  const rawStream: number[] = Array.isArray(rawInput)
    ? rawInput
    : attention.tokens.flatMap((tok) => tok.hilbertState);

  const weights: number[] = [];
  if (Array.isArray(rawInput)) {
    rawInput.forEach((val, idx) => {
      const anchor = anchors[idx % anchors.length];
      const lorenz = lorenzContinuation[idx % lorenzContinuation.length];
      const attnMod =
        attention.outputStates.length > 0
          ? attention.outputStates[idx % attention.outputStates.length][0]
          : 1.0;
      weights.push(
        val * R_INFINITY * (anchor.x + anchor.y + anchor.z) + 0.001 * lorenz.x * attnMod,
      );
    });
  } else {
    attention.outputStates.forEach((state, idx) => {
      const anchor = anchors[idx % anchors.length];
      const lorenz = lorenzContinuation[idx % lorenzContinuation.length];
      state.forEach((amp, dIdx) => {
        weights.push(
          amp * R_INFINITY * (anchor.x + anchor.y + anchor.z) +
            0.001 * (dIdx % 2 === 0 ? lorenz.x : lorenz.y),
        );
      });
    });
  }

  const canonicalHash = quantumHash(buf, passkey);
  const integritySeal = `SEALED_NODES_${anchors.length}_LEN_${buf.length}_${canonicalHash.slice(0, 16)}`;

  return {
    anchors,
    lorenzContinuation,
    attention,
    integritySeal,
    canonicalHash,
    weights,
    rawStream,
    binaryLength: buf.length,
  };
}
