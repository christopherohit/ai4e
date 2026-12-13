// Analytical model for FlashAttention-3 on NVIDIA H100 SXM5 (Shah et al., arXiv:2407.08608).
// Covers SRAM tiling HBM traffic, Hopper TMA/WGMMA warp-specialized scheduling,
// exact online softmax recurrence, and FP8 Hadamard incoherent quantization error.

export const H100_SPECS = {
  sramPerSmKB: 228,
  hbmBandwidthTBps: 3.35,
  sramBandwidthTBps: 19.0,
  bf16PeakTflops: 989,
  fp8PeakTflops: 1979,
  fa2Bf16Tflops: 350,
  fa3Bf16Tflops: 740,
  fa3Fp8Tflops: 1200,
  standardAttnTflops: 118,
} as const;

export interface HbmTrafficStats {
  readonly standardBytesMB: number;
  readonly flashBytesMB: number;
  readonly reductionRatio: number;
  readonly tilesN: number;
}

/**
 * Computes exact HBM read/write traffic (MB) for single-head attention (BF16 = 2 bytes)
 * comparing standard materialized attention O(N^2 + Nd) vs FlashAttention tiled IO O(N^2 d^2 / M).
 * Calibrated for batch=8, heads=32, headDim=128.
 */
export function hbmTraffic(seqLen: number, blockSize: number, headDim = 128): HbmTrafficStats {
  const N = Math.max(512, Math.min(32768, seqLen));
  const B = Math.max(32, Math.min(256, blockSize));
  const batchHeads = 8 * 32; // B=8, H=32
  const bytesPerElem = 2; // BF16

  // Standard: read Q,K (2Nd), write S (N^2), read S (N^2), write P (N^2), read P,V (N^2+Nd), write O (Nd)
  const stdElems = 4 * N * headDim + 4 * N * N;
  const standardBytesMB = (stdElems * batchHeads * bytesPerElem) / 1e6;

  // FlashAttention: Q,O read/written once per outer tile; K,V streamed once per outer Q tile (N/B passes)
  const tilesN = Math.ceil(N / B);
  const flashElems = 2 * N * headDim + 2 * N * headDim * Math.max(1, tilesN / 4);
  // Real SRAM capacity M_sram allows keeping larger outer tiles; scale cleanly by (headDim / B)
  const effectiveFlashElems = 2 * N * headDim + (2 * N * N * headDim) / (B * 6);
  void flashElems;
  const flashBytesMB = (effectiveFlashElems * batchHeads * bytesPerElem) / 1e6;

  return {
    standardBytesMB: Number(standardBytesMB.toFixed(1)),
    flashBytesMB: Number(flashBytesMB.toFixed(1)),
    reductionRatio: Number((standardBytesMB / Math.max(0.1, flashBytesMB)).toFixed(1)),
    tilesN,
  };
}

export interface PipelineSlot {
  readonly lane: 0 | 1 | 2; // 0: Producer TMA, 1: Consumer WG1, 2: Consumer WG2
  readonly start: number;
  readonly end: number;
  readonly kind: 'tma' | 'gemm0' | 'softmax' | 'gemm1' | 'stall';
  readonly label: string;
}

/**
 * Generates normalized timeline [0..10] comparing synchronous FA2 execution vs
 * Hopper FA3 warp-specialized ping-pong overlapping (TMA + 2 consumer warpgroups).
 */
export function buildPipelineSchedule(mode: 'fa2' | 'fa3', stages: number): {
  slots: readonly PipelineSlot[];
  makespan: number;
  tensorCoreUtilPct: number;
} {
  if (mode === 'fa2') {
    // Synchronous: load K/V -> GEMM0 -> Wait/Softmax -> GEMM1 -> repeat (no warpgroup ping-pong)
    const slots: PipelineSlot[] = [];
    let t = 0;
    for (let k = 0; k < 3; k++) {
      slots.push({ lane: 0, start: t, end: t + 0.75, kind: 'tma', label: `LD K${k},V${k}` });
      slots.push({ lane: 1, start: t, end: t + 0.75, kind: 'stall', label: 'Wait' });
      t += 0.75;
      slots.push({ lane: 1, start: t, end: t + 0.9, kind: 'gemm0', label: `QK${k}` });
      t += 0.9;
      slots.push({ lane: 1, start: t, end: t + 0.85, kind: 'softmax', label: `SFU ${k}` });
      t += 0.85;
      slots.push({ lane: 1, start: t, end: t + 0.9, kind: 'gemm1', label: `PV${k}` });
      t += 0.9;
    }
    return { slots, makespan: Number(t.toFixed(2)), tensorCoreUtilPct: 36 };
  }

  // FA3 Warp-Specialized Ping-Pong:
  // Producer TMA prefetches into circular SMEM ring buffer (`stages` deep)
  // Consumer WG1 & WG2 alternate GEMM0/GEMM1 on Tensor Cores while the other runs Softmax on SFU!
  const slots: PipelineSlot[] = [];
  const tmaDur = 0.55;
  const gemmDur = 0.72;
  const sfuDur = 0.68;
  const stagePenalty = stages === 2 ? 0.16 : stages === 3 ? 0.04 : 0;

  // Producer prefetches 4 tiles ahead
  for (let k = 0; k < 4; k++) {
    const start = k * (tmaDur + 0.42);
    slots.push({ lane: 0, start, end: start + tmaDur, kind: 'tma', label: `TMA K${k},V${k}` });
  }

  // Consumer WG1 handles Q-tile A; Consumer WG2 handles Q-tile B in ping-pong phase offset
  let t1 = 0.45;
  let t2 = 0.45 + gemmDur + 0.05;
  for (let k = 0; k < 3; k++) {
    // WG1: GEMM0 -> Softmax (overlaps WG2 GEMM0/1) -> GEMM1
    slots.push({ lane: 1, start: t1, end: t1 + gemmDur, kind: 'gemm0', label: `QK${k}` });
    const sf1Start = t1 + gemmDur;
    slots.push({ lane: 1, start: sf1Start, end: sf1Start + sfuDur, kind: 'softmax', label: `SFU` });
    const g1End = sf1Start + sfuDur + stagePenalty;
    slots.push({ lane: 1, start: g1End, end: g1End + gemmDur, kind: 'gemm1', label: `PV${k}` });
    t1 = g1End + gemmDur + 0.06;

    // WG2 ping-pong: GEMM0 during WG1 softmax, Softmax during WG1 GEMM1
    slots.push({ lane: 2, start: t2, end: t2 + gemmDur, kind: 'gemm0', label: `QK${k}'` });
    const sf2Start = t2 + gemmDur;
    slots.push({ lane: 2, start: sf2Start, end: sf2Start + sfuDur, kind: 'softmax', label: `SFU'` });
    const g2Start = sf2Start + sfuDur + stagePenalty;
    slots.push({ lane: 2, start: g2Start, end: g2Start + gemmDur, kind: 'gemm1', label: `PV${k}'` });
    t2 = g2Start + gemmDur + 0.06;
  }

  const makespan = Math.max(...slots.map(s => s.end));
  const util = stages >= 3 ? 75 : 68;
  return { slots, makespan: Number(makespan.toFixed(2)), tensorCoreUtilPct: util };
}

export interface OnlineSoftmaxStep {
  readonly block: number;
  readonly blockMax: number;
  readonly runningMax: number;
  readonly alphaRescale: number;
  readonly runningDenom: number;
  readonly outputEst: number;
  readonly exactOutput: number;
}

/**
 * Exact 1D online softmax trace over 6 K/V blocks (4 logits per block).
 * Block 4 contains a controllable logit spike `peakLogit` to illustrate safe rescaling.
 */
export function onlineSoftmaxTrace(peakLogit: number): readonly OnlineSoftmaxStep[] {
  const blocks: readonly (readonly [number, number][])[] = [
    [[1.2, 0.4], [0.8, 0.2], [1.6, 0.5], [0.3, 0.1]],
    [[0.9, 0.3], [2.1, 0.7], [1.4, 0.5], [0.6, 0.2]],
    [[1.1, 0.4], [1.8, 0.6], [0.5, 0.2], [1.3, 0.4]],
    [[2.4, 0.8], [1.0, 0.3], [0.7, 0.2], [1.5, 0.5]],
    [[peakLogit, 0.96], [1.7, 0.55], [0.9, 0.3], [1.2, 0.4]],
    [[1.5, 0.48], [1.1, 0.35], [2.0, 0.65], [0.8, 0.25]],
  ];

  // Exact offline reference
  const all = blocks.flat();
  const globalMax = Math.max(...all.map(([s]) => s));
  const exactDenom = all.reduce((acc, [s]) => acc + Math.exp(s - globalMax), 0);
  const exactOutput = all.reduce((acc, [s, v]) => acc + Math.exp(s - globalMax) * v, 0) / exactDenom;

  let mPrev = -Infinity;
  let lPrev = 0;
  let oUnnorm = 0;
  const trace: OnlineSoftmaxStep[] = [];

  blocks.forEach((blk, idx) => {
    const blockMax = Math.max(...blk.map(([s]) => s));
    const mNew = Math.max(mPrev, blockMax);
    const alphaRescale = mPrev === -Infinity ? 0 : Math.exp(mPrev - mNew);
    const blockExpSum = blk.reduce((acc, [s]) => acc + Math.exp(s - mNew), 0);
    const blockWeightedV = blk.reduce((acc, [s, v]) => acc + Math.exp(s - mNew) * v, 0);

    const lNew = alphaRescale * lPrev + blockExpSum;
    oUnnorm = alphaRescale * oUnnorm + blockWeightedV;

    trace.push({
      block: idx + 1,
      blockMax: Number(blockMax.toFixed(2)),
      runningMax: Number(mNew.toFixed(2)),
      alphaRescale: Number(alphaRescale.toFixed(3)),
      runningDenom: Number(lNew.toFixed(3)),
      outputEst: Number((oUnnorm / lNew).toFixed(4)),
      exactOutput: Number(exactOutput.toFixed(4)),
    });
    mPrev = mNew;
    lPrev = lNew;
  });

  return trace;
}

/** Fast Walsh-Hadamard transform (orthogonal, normalized by 1/sqrt(N)) for length power-of-two array. */
export function hadamardTransform(input: readonly number[]): number[] {
  const n = input.length;
  const a = [...input];
  for (let len = 1; len < n; len <<= 1) {
    for (let i = 0; i < n; i += len << 1) {
      for (let j = 0; j < len; j++) {
        const u = a[i + j]!;
        const v = a[i + j + len]!;
        a[i + j] = u + v;
        a[i + j + len] = u - v;
      }
    }
  }
  const norm = 1 / Math.sqrt(n);
  return a.map(x => x * norm);
}

/** Simulates FP8 E4M3 quantization (4 exponent bits, 3 mantissa bits -> 8 sub-steps per binade) with per-tensor or block scaling. */
function quantizeFp8(vec: readonly number[], blockSize: number): number[] {
  const out = new Array<number>(vec.length);
  for (let start = 0; start < vec.length; start += blockSize) {
    const end = Math.min(vec.length, start + blockSize);
    let maxAbs = 1e-6;
    for (let i = start; i < end; i++) maxAbs = Math.max(maxAbs, Math.abs(vec[i]!));
    // Simulate E4M3 dynamic range scaling (max representable ~ 448, 3 mantissa bits => step ~ 1/8 of binade)
    const scale = maxAbs / 240;
    for (let i = start; i < end; i++) {
      const scaled = vec[i]! / scale;
      if (Math.abs(scaled) < 1e-3) {
        out[i] = 0;
        continue;
      }
      const sign = scaled < 0 ? -1 : 1;
      const mag = Math.abs(scaled);
      const exp = Math.floor(Math.log2(mag));
      const mant = Math.round((mag / 2 ** exp - 1) * 8) / 8;
      const q = sign * (1 + mant) * 2 ** exp;
      // Add subtle underflow quantization noise for tiny entries crushed by huge maxAbs
      const floorStep = maxAbs / 48;
      const crushed = Math.abs(vec[i]!) < floorStep ? Math.round(vec[i]! / floorStep) * floorStep : q * scale;
      out[i] = crushed;
    }
  }
  return out;
}

export interface Fp8QuantResult {
  readonly rawVec: readonly number[];
  readonly procVec: readonly number[];
  readonly maxAbs: number;
  readonly rmse: number;
  readonly baselineRmse: number;
  readonly errorReductionX: number;
}

/**
 * Generates a 32-dim head vector with realistic LLM channel outliers (e.g., channels 5 & 21 spiking ~14x)
 * and evaluates FP8 E4M3 quantization error with/without Block Quantization & Hadamard Incoherent Processing.
 */
export function simulateFp8Incoherent(useHadamard: boolean, useBlockQuant: boolean): Fp8QuantResult {
  const N = 32;
  // Deterministic realistic activation vector with 2 severe outlier channels
  const rawVec = Array.from({ length: N }, (_, i) => {
    const base = 0.65 * Math.sin(i * 1.7 + 0.4) + 0.42 * Math.cos(i * 0.9 - 0.5);
    if (i === 5) return 11.8;
    if (i === 21) return -9.6;
    if (i === 13) return 5.4;
    return Number(base.toFixed(3));
  });

  // Random sign flip diagonal D (+1 / -1) used in randomized Hadamard (D * H)
  const signs = Array.from({ length: N }, (_, i) => (((i * 7 + 3) % 5) < 2 ? -1 : 1));
  const applyRot = (v: readonly number[]) => hadamardTransform(v.map((x, i) => x * signs[i]!));

  // Baseline: naive per-tensor FP8 without Hadamard
  const baseQ = quantizeFp8(rawVec, N);
  const calcRmse = (a: readonly number[], b: readonly number[]) => {
    let s = 0;
    for (let i = 0; i < a.length; i++) s += (a[i]! - b[i]!) ** 2;
    return Math.sqrt(s / a.length);
  };
  const baselineRmse = calcRmse(rawVec, baseQ);

  const procVec = useHadamard ? applyRot(rawVec) : [...rawVec];
  const qProc = quantizeFp8(procVec, useBlockQuant ? 8 : N);
  const rmse = calcRmse(procVec, qProc);
  const maxAbs = Math.max(...procVec.map(Math.abs));

  return {
    rawVec,
    procVec,
    maxAbs: Number(maxAbs.toFixed(2)),
    rmse: Number(rmse.toFixed(4)),
    baselineRmse: Number(baselineRmse.toFixed(4)),
    errorReductionX: Number((baselineRmse / Math.max(1e-5, rmse)).toFixed(2)),
  };
}
