// Analytical model for Multi-Head Latent Attention (MLA) in DeepSeek-V2 (arXiv:2405.04434)
// and DeepSeek-V3 (arXiv:2412.19437): KV footprint, matrix absorption compute/IO,
// decoupled RoPE overhead, and 61-layer BF16 HBM memory curves across 4K..128K context.

export const DEEPSEEK_V3_MLA = {
  layers: 61,
  dModel: 7168,
  nHeads: 128,
  headDim: 128,
  dc: 512,
  dcPrime: 1536,
  dRope: 64,
  v2KvReductionVs67BPct: 93.3,
  v2ThroughputGainX: 5.76,
  v2TrainingCostSavePct: 42.5,
} as const;

export interface KvPerTokenBreakdown {
  readonly mhaElems: number;
  readonly gqa8Elems: number;
  readonly mlaElems: number;
  readonly mhaBytesPerLayer: number;
  readonly gqa8BytesPerLayer: number;
  readonly mlaBytesPerLayer: number;
  readonly mlaVsMhaSavingPct: number;
  readonly gqaEquivGroups: number;
}

/**
 * Computes per-token per-layer KV cache elements and BF16 bytes (2 B/elem)
 * for MHA (nHeads), GQA (8 KV groups), and MLA (dc latent + dRope shared key).
 */
export function kvPerTokenStats(nHeads: number, dc: number, dRope = 64, headDim = 128): KvPerTokenBreakdown {
  const nh = Math.max(16, Math.min(128, nHeads));
  const mhaElems = 2 * nh * headDim;
  const gqaGroups = Math.min(8, nh);
  const gqa8Elems = 2 * gqaGroups * headDim;
  const mlaElems = dc + dRope;
  const bytes = 2; // BF16

  const mlaVsMhaSavingPct = (1 - mlaElems / mhaElems) * 100;
  const gqaEquivGroups = mlaElems / (2 * headDim);

  return {
    mhaElems,
    gqa8Elems,
    mlaElems,
    mhaBytesPerLayer: mhaElems * bytes,
    gqa8BytesPerLayer: gqa8Elems * bytes,
    mlaBytesPerLayer: mlaElems * bytes,
    mlaVsMhaSavingPct: Number(mlaVsMhaSavingPct.toFixed(2)),
    gqaEquivGroups: Number(gqaEquivGroups.toFixed(2)),
  };
}

export interface AbsorptionDecodeStats {
  readonly mode: 'naive' | 'absorbed';
  readonly hbmReadMBPerStep: number;
  readonly gflopsPerStep: number;
  readonly arithmeticIntensity: number;
  readonly relativeDecodeSpeedup: number;
}

/**
 * Compares Naive MLA Decode (reconstructing full K,V = W^UK c^KV, W^UV c^KV per step)
 * vs Matrix-Absorbed MLA Decode (absorbing W^UK into W^Q and W^UV into W^O) at 16K context, 1 layer, BF16.
 */
export function absorptionDecodeCompare(
  mode: 'naive' | 'absorbed',
  batchSize: number,
  seqLen = 16384,
): AbsorptionDecodeStats {
  const B = Math.max(1, Math.min(64, batchSize));
  const L = seqLen;
  const nh = DEEPSEEK_V3_MLA.nHeads;
  const dh = DEEPSEEK_V3_MLA.headDim;
  const dc = DEEPSEEK_V3_MLA.dc;
  const dr = DEEPSEEK_V3_MLA.dRope;

  // Naive: must read latent c_t (B*L*576) AND write/read reconstructed K,V (2*B*L*nh*dh) if materialized per head
  // Plus W^UK, W^UV up-projection FLOPs across all L historical tokens!
  const naiveBytes = (B * L * (dc + dr) + 2 * B * L * nh * dh) * 2;
  const naiveFlops = 2 * B * L * nh * (2 * dh * dc + 2 * dh); // up-proj K,V for every cached token + QK + PV

  // Absorbed: read ONLY compressed c_t^KV + k_t^R once from HBM; compute q_absorbed = q * W^UK once per current token!
  // Then dot(q_absorbed, c_t^KV) across L tokens directly in latent dim d_c!
  const absorbedBytes = (B * L * (dc + dr) + B * nh * (dc + dr)) * 2;
  const absorbedFlops = 2 * B * nh * (2 * dh * dc) + 2 * B * L * nh * (2 * dc + dr);

  const bytes = mode === 'naive' ? naiveBytes : absorbedBytes;
  const flops = mode === 'naive' ? naiveFlops : absorbedFlops;
  const hbmReadMB = bytes / 1e6;
  const gflops = flops / 1e9;
  const ai = flops / Math.max(1, bytes);

  // Decode is HBM-bandwidth bound on H100 (3.35 TB/s): speedup scales mostly with HBM reduction
  const speedup = naiveBytes / Math.max(1, absorbedBytes);

  return {
    mode,
    hbmReadMBPerStep: Number(hbmReadMB.toFixed(1)),
    gflopsPerStep: Number(gflops.toFixed(2)),
    arithmeticIntensity: Number(ai.toFixed(1)),
    relativeDecodeSpeedup: mode === 'absorbed' ? Number(speedup.toFixed(1)) : 1.0,
  };
}

export interface RopeSplitStats {
  readonly dRope: number;
  readonly totalCachedDims: number;
  readonly ropeOverheadPct: number;
  readonly posResolutionScore: number;
  readonly absorbedOk: boolean;
}

/** Analyzes trade-off of decoupled RoPE dimension d_R^h alongside d_c = 512 latent content cache. */
export function decoupledRopeStats(dRope: number, dc = 512): RopeSplitStats {
  const dr = Math.max(0, Math.min(128, dRope));
  const totalCachedDims = dc + dr;
  const ropeOverheadPct = (dr / totalCachedDims) * 100;
  // Positional fidelity saturates cleanly around d_R^h = 64 (32 rotary frequency pairs)
  const posResolutionScore = dr === 0 ? 12 : Math.min(99.5, 100 * (1 - Math.exp(-dr / 18)));
  return {
    dRope: dr,
    totalCachedDims,
    ropeOverheadPct: Number(ropeOverheadPct.toFixed(1)),
    posResolutionScore: Number(posResolutionScore.toFixed(1)),
    absorbedOk: true,
  };
}

/** Full-model BF16 KV cache footprint in GB across all 61 DeepSeek-V3 layers for given batchSize & seqLen. */
export function fullModelKvCacheGB(
  arch: 'mha' | 'gqa8' | 'mla',
  batchSize: number,
  seqLen: number,
  dc: number = DEEPSEEK_V3_MLA.dc,
): number {
  const layers = DEEPSEEK_V3_MLA.layers;
  const nh = DEEPSEEK_V3_MLA.nHeads;
  const dh = DEEPSEEK_V3_MLA.headDim;
  const elemsPerLayer = arch === 'mha' ? 2 * nh * dh : arch === 'gqa8' ? 2 * 8 * dh : dc + DEEPSEEK_V3_MLA.dRope;
  const bytes = batchSize * seqLen * layers * elemsPerLayer * 2; // BF16 = 2 bytes
  return Number((bytes / 1e9).toFixed(2));
}
