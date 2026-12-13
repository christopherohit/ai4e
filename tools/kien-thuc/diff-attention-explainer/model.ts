// Analytical model for Differential Transformer (Ye et al., arXiv:2410.05258)
// and Attention Sinks (Xiao et al., StreamingLLM, arXiv:2309.17453).

export const TOKENS = ['<bos>', 'Hợp', 'đồng', 'mã', 'A74', 'ghi', 'hạn', 'chót?'] as const;

export const DIFF_BENCHMARKS = {
  scalingEfficiencyPct: 65, // 65% params/tokens to match standard Transformer
  multiNeedleDiff: 0.85,
  multiNeedleStd: 0.55,
  quant4BitGainPct: 25,
} as const;

/** Exact softmax over a prefix [0..maxIdx] of logits (causal mask). */
function causalSoftmax(logits: readonly number[], maxIdx: number): number[] {
  const n = logits.length;
  let m = -Infinity;
  for (let j = 0; j <= maxIdx; j++) m = Math.max(m, logits[j]!);
  const exps = new Array<number>(n).fill(0);
  let sum = 0;
  for (let j = 0; j <= maxIdx; j++) {
    const e = Math.exp(logits[j]! - m);
    exps[j] = e;
    sum += e;
  }
  return exps.map(e => e / Math.max(1e-9, sum));
}

export interface DiffHeatmapResult {
  readonly stdMap: number[][];
  readonly noiseMap: number[][];
  readonly diffMap: number[][];
  readonly signalToNoiseStd: number;
  readonly signalToNoiseDiff: number;
  readonly noiseMassPctStd: number;
  readonly noiseMassPctDiff: number;
}

/**
 * Generates an 8x8 causal attention matrix for TOKENS where row 7 ("chót?") queries
 * true answer tokens (idx 3 "mã", idx 4 "A74") amidst a strong <bos> sink (idx 0)
 * and common-mode filler distraction (idx 1,2,5,6).
 */
export function computeDiffHeatmaps(lambda: number, noiseStrength: number): DiffHeatmapResult {
  const n = TOKENS.length;
  const stdMap: number[][] = [];
  const noiseMap: number[][] = [];
  const diffMap: number[][] = [];

  for (let i = 0; i < n; i++) {
    const l1 = new Array<number>(n).fill(-1e9);
    const l2 = new Array<number>(n).fill(-1e9);

    for (let j = 0; j <= i; j++) {
      // Common-mode attention sink at token 0 + diffuse filler noise shared across both maps
      const sinkBias = j === 0 ? 1.85 + 1.15 * noiseStrength : 0;
      const fillerCommon = (j > 0 && j !== 3 && j !== 4)
        ? 0.45 + 1.1 * noiseStrength * (0.65 + 0.35 * Math.sin((i + 1) * (j + 2)))
        : 0.2;
      const localPrev = j === i - 1 ? 0.55 : 0;

      // True semantic target signal appears strongly ONLY in map 1 (Q1 K1^T), not in map 2 (Q2 K2^T)
      const isTargetLink = (i >= 6 && (j === 3 || j === 4)) || (i === 4 && j === 3) || (i === 2 && j === 1);
      const signal1 = isTargetLink ? (j === 4 && i === 7 ? 2.95 : 2.15) : 0;
      const signal2 = isTargetLink ? 0.12 : 0;

      l1[j] = sinkBias + fillerCommon + localPrev + signal1;
      l2[j] = sinkBias + fillerCommon * 0.98 + localPrev * 0.85 + signal2;
    }

    const a1 = causalSoftmax(l1, i);
    const a2 = causalSoftmax(l2, i);
    const diff = a1.map((v, j) => (j <= i ? v - lambda * a2[j]! : 0));
    stdMap.push(a1);
    noiseMap.push(a2);
    diffMap.push(diff);
  }

  // Evaluate final query row (i = 7, "chót?") on target tokens {3,4} vs noise tokens {0,1,2,5,6,7}
  const lastStd = stdMap[n - 1]!;
  const lastDiff = diffMap[n - 1]!;
  const sigStd = lastStd[3]! + lastStd[4]!;
  const noiStd = lastStd.reduce((acc, v, j) => (j !== 3 && j !== 4 ? acc + Math.abs(v) : acc), 0);

  const sigDiff = Math.max(0, lastDiff[3]!) + Math.max(0, lastDiff[4]!);
  const noiDiff = lastDiff.reduce((acc, v, j) => (j !== 3 && j !== 4 ? acc + Math.abs(v) : acc), 0);

  return {
    stdMap,
    noiseMap,
    diffMap,
    signalToNoiseStd: Number((sigStd / Math.max(1e-4, noiStd)).toFixed(2)),
    signalToNoiseDiff: Number((sigDiff / Math.max(1e-4, noiDiff)).toFixed(2)),
    noiseMassPctStd: Number(((noiStd / Math.max(1e-4, sigStd + noiStd)) * 100).toFixed(1)),
    noiseMassPctDiff: Number(((noiDiff / Math.max(1e-4, sigDiff + noiDiff)) * 100).toFixed(1)),
  };
}

/** Exact layer-dependent initialization formula from arXiv:2410.05258: lambda_init(l) = 0.8 - 0.6 * exp(-0.3 * (l - 1)). */
export function lambdaInitForLayer(layer: number): number {
  const l = Math.max(1, Math.min(32, layer));
  return Number((0.8 - 0.6 * Math.exp(-0.3 * (l - 1))).toFixed(3));
}

export interface SinkProfile {
  readonly tokens: readonly { readonly label: string; readonly role: 'sink' | 'filler' | 'target'; readonly stdMass: number; readonly diffMass: number }[];
  readonly stdSinkPct: number;
  readonly diffSinkPct: number;
  readonly stdTargetPct: number;
  readonly diffTargetPct: number;
}

/** Models attention distribution over a 16-token span at a given layer depth l (showing strong <bos> sink in deeper layers). */
export function attentionSinkProfile(layer: number): SinkProfile {
  const depthFactor = Math.min(1, (layer - 1) / 14);
  const lam = lambdaInitForLayer(layer);
  const roles: ('sink' | 'filler' | 'target')[] = [
    'sink', 'filler', 'filler', 'filler', 'filler', 'filler', 'target', 'target',
    'filler', 'filler', 'filler', 'filler', 'target', 'filler', 'filler', 'filler',
  ];

  // Standard softmax dumps 45%..66% onto <bos> as depth increases
  const rawStd = roles.map((r, i) => {
    if (r === 'sink') return 0.44 + 0.22 * depthFactor;
    if (r === 'target') return i === 6 ? 0.085 : i === 7 ? 0.075 : 0.055;
    return 0.015 + 0.008 * Math.sin(i * 1.3);
  });
  const sumStd = rawStd.reduce((a, b) => a + b, 0);
  const stdNorm = rawStd.map(v => v / sumStd);

  // Second softmax models common-mode sink + background uniformly
  const rawNoise = roles.map((r, i) => {
    if (r === 'sink') return 0.48 + 0.24 * depthFactor;
    if (r === 'target') return 0.018;
    return 0.017 + 0.008 * Math.sin(i * 1.3);
  });
  const sumN = rawNoise.reduce((a, b) => a + b, 0);
  const noiseNorm = rawNoise.map(v => v / sumN);

  // Differential net positive attention weight normalized by L1 magnitude for clean share comparison
  const rawDiff = stdNorm.map((v, i) => Math.max(0, v - lam * noiseNorm[i]!));
  const sumDiff = rawDiff.reduce((a, b) => a + b, 0) || 1;
  const diffNorm = rawDiff.map(v => v / sumDiff);

  const tokens = roles.map((role, i) => ({
    label: i === 0 ? '<bos>' : role === 'target' ? `Key${i}` : `t${i}`,
    role,
    stdMass: Number((stdNorm[i]! * 100).toFixed(1)),
    diffMass: Number((diffNorm[i]! * 100).toFixed(1)),
  }));

  const stdSinkPct = tokens[0]!.stdMass;
  const diffSinkPct = tokens[0]!.diffMass;
  const stdTargetPct = Number(tokens.filter(t => t.role === 'target').reduce((a, b) => a + b.stdMass, 0).toFixed(1));
  const diffTargetPct = Number(tokens.filter(t => t.role === 'target').reduce((a, b) => a + b.diffMass, 0).toFixed(1));

  return { tokens, stdSinkPct, diffSinkPct, stdTargetPct, diffTargetPct };
}

export interface RetrievalPoint {
  readonly depthPct: number;
  readonly stdAcc: number;
  readonly diffAcc: number;
}

/** Multi-needle retrieval accuracy across context depth (0%..100%), calibrated to arXiv:2410.05258 (~0.85 vs ~0.55 at N=4/6). */
export function keyRetrievalCurve(needles: 1 | 4 | 6): readonly RetrievalPoint[] {
  const depths = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
  return depths.map(d => {
    const mid = Math.sin((d / 100) * Math.PI); // peaks at 50% (Lost in the Middle)
    if (needles === 1) {
      return {
        depthPct: d,
        stdAcc: Number((93 - 19 * mid - 0.03 * d).toFixed(1)),
        diffAcc: Number((97 - 3.5 * mid).toFixed(1)),
      };
    }
    if (needles === 4) {
      return {
        depthPct: d,
        stdAcc: Number((74 - 28 * mid - 0.04 * d).toFixed(1)),
        diffAcc: Number((90 - 7.5 * mid).toFixed(1)),
      };
    }
    // N = 6 multi-needle (hardest setting)
    return {
      depthPct: d,
      stdAcc: Number((62 - 26 * mid - 0.03 * d).toFixed(1)),
      diffAcc: Number((86 - 8 * mid).toFixed(1)),
    };
  });
}

export const OUTLIER_AND_QUANT = {
  /** Top-12 largest channel activation magnitudes (representative of arXiv:2410.05258 Table 6 findings). */
  stdOutliers: [148, 112, 86, 61, 44, 33, 27, 22, 18, 15, 13, 11] as readonly number[],
  diffOutliers: [24, 21, 19, 17, 15, 14, 13, 12, 11, 10, 9.5, 9] as readonly number[],
  /** Zero-shot accuracy (%) across quantization bit-widths (calibrated to 4-bit Diff ≈ 6-bit Std, +25% over 4-bit Std). */
  bitLabels: ['16-bit', '8-bit', '6-bit', '4-bit'] as readonly string[],
  stdQuantAcc: [70.6, 70.1, 68.4, 43.2] as readonly number[],
  diffQuantAcc: [71.8, 71.5, 70.9, 68.5] as readonly number[],
} as const;
