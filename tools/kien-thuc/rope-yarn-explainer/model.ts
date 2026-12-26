// Analytical model for RoPE (Su et al., arXiv:2104.09864), YaRN (Peng et al., arXiv:2309.00071),
// and 1M-token extrapolation recipes (ABF base 10M + YaRN + Dual Chunk Attention).

export const ROPE_DEFAULTS = {
  headDim: 128,
  pairs: 64,
  origCtx: 4096,
  defaultBase: 10000,
  yarnAlpha: 1,
  yarnBeta: 32,
  llama7bPpl128k: 2.37,
  llama13bPpl128k: 2.24,
} as const;

/** Base RoPE angular frequency theta_i = base^(-2i / d) for pair index i in [0..63]. */
export function ropeTheta(pairIdx: number, base = 10000, headDim = 128): number {
  return base ** ((-2 * pairIdx) / headDim);
}

/** Wavelength lambda_i = 2*pi / theta_i (number of tokens for one full 2*pi rotation). */
export function ropeWavelength(pairIdx: number, base = 10000, headDim = 128): number {
  return (2 * Math.PI) / ropeTheta(pairIdx, base, headDim);
}

/** YaRN NTK-by-parts piecewise ramp gamma(r) in [0, 1] where r = L / lambda_i is rotations in training window L. */
export function yarnRamp(rotationsInL: number, alpha: number, beta: number): number {
  const b = Math.max(alpha + 0.5, beta);
  if (rotationsInL < alpha) return 0; // low freq -> full linear interpolation (theta / s)
  if (rotationsInL > b) return 1; // high freq -> untouched extrapolation (theta)
  return (rotationsInL - alpha) / (b - alpha);
}

export interface SpectrumPoint {
  readonly pairIdx: number;
  readonly rotationsInL: number;
  readonly gamma: number;
  readonly logWaveVanilla: number;
  readonly logWavePI: number;
  readonly logWaveNTK: number;
  readonly logWaveYaRN: number;
}

/** Computes log10 effective wavelengths across all 64 rotary pairs for Vanilla, PI, NTK-aware, and YaRN. */
export function computeFrequencySpectrum(
  scale: number,
  alpha: number,
  beta: number,
  base = 10000,
  origCtx = 4096,
): readonly SpectrumPoint[] {
  const s = Math.max(1, scale);
  const d = ROPE_DEFAULTS.headDim;
  // NTK-aware adjusted base: b' = b * s^(d / (d - 2))
  const ntkBase = base * s ** (d / (d - 2));

  return Array.from({ length: ROPE_DEFAULTS.pairs }, (_, i) => {
    const theta = ropeTheta(i, base, d);
    const wave = (2 * Math.PI) / theta;
    const r = origCtx / wave;
    const g = yarnRamp(r, alpha, beta);

    const thetaPI = theta / s;
    const thetaNTK = ropeTheta(i, ntkBase, d);
    const thetaYaRN = (1 - g) * (theta / s) + g * theta;

    return {
      pairIdx: i,
      rotationsInL: r,
      gamma: g,
      logWaveVanilla: Math.log10(wave),
      logWavePI: Math.log10((2 * Math.PI) / thetaPI),
      logWaveNTK: Math.log10((2 * Math.PI) / thetaNTK),
      logWaveYaRN: Math.log10((2 * Math.PI) / thetaYaRN),
    };
  });
}

/** Exact YaRN attention temperature factor sqrt(1/t) = 0.1 * ln(s) + 1 (arXiv:2309.00071 Eq. 22). */
export function yarnSqrtInvTemp(scale: number): number {
  const s = Math.max(1, scale);
  return 0.1 * Math.log(s) + 1;
}

export interface EntropySim {
  readonly scale: number;
  readonly sqrtInvT: number;
  readonly invT: number;
  readonly unscaledEntropy: number;
  readonly scaledEntropy: number;
  readonly targetEntropy: number;
  readonly unscaledPeakProb: number;
  readonly scaledPeakProb: number;
  readonly unscaledProbs: readonly number[];
  readonly scaledProbs: readonly number[];
}

/**
 * Simulates softmax entropy drift as effective context expands by scale s = L'/L (4K -> 1M)
 * with and without YaRN attention temperature scaling 1/t = (0.1 ln(s) + 1)^2.
 */
export function simulateAttentionEntropy(scale: number): EntropySim {
  const s = Math.max(1, scale);
  const sqrtInvT = yarnSqrtInvTemp(s);
  const invT = sqrtInvT * sqrtInvT;

  // Model 16 representative key buckets: bucket 3 is true relevant match, remaining 15 represent growing background keys
  // As scale s grows, more background tokens share probability mass, represented by +ln(s) multiplicity on noise buckets
  const logits = Array.from({ length: 16 }, (_, i) => {
    if (i === 3) return 4.2;
    if (i === 10) return 2.55;
    return 0.8 + 0.35 * Math.sin(i * 1.9);
  });

  const evalSoftmax = (tempMul: number, scaleFactor: number) => {
    // Background buckets gain effective multiplicity proportional to scaleFactor
    const effLogits = logits.map((z, i) => z * tempMul + (i !== 3 && i !== 10 ? 0.52 * Math.log(scaleFactor) : 0));
    const m = Math.max(...effLogits);
    const exps = effLogits.map(v => Math.exp(v - m));
    const sum = exps.reduce((a, b) => a + b, 0);
    const probs = exps.map(e => e / sum);
    const entropy = -probs.reduce((acc, p) => acc + (p > 1e-9 ? p * Math.log(p) : 0), 0);
    return { probs, entropy, peak: probs[3]! };
  };

  const base = evalSoftmax(1.0, 1.0);
  const unscaled = evalSoftmax(1.0, s);
  const scaled = evalSoftmax(invT, s);

  return {
    scale: s,
    sqrtInvT: Number(sqrtInvT.toFixed(3)),
    invT: Number(invT.toFixed(3)),
    unscaledEntropy: Number(unscaled.entropy.toFixed(2)),
    scaledEntropy: Number(scaled.entropy.toFixed(2)),
    targetEntropy: Number(base.entropy.toFixed(2)),
    unscaledPeakProb: Number((unscaled.peak * 100).toFixed(1)),
    scaledPeakProb: Number((scaled.peak * 100).toFixed(1)),
    unscaledProbs: unscaled.probs,
    scaledProbs: scaled.probs,
  };
}

export interface PerplexityPoint { readonly ctxK: number; readonly pi: number; readonly ntk: number; readonly yarn16: number; readonly yarn32: number }

/**
 * Bảng 7 của bài báo YaRN (arXiv:2309.00071), Llama 2 7B, perplexity cửa sổ trượt trên mười tài liệu Proof-pile dài 128K.
 * pi: Together LLaMA-2-7B-32K (nội suy đều, học tới 32K). ntk: Code Llama 7B (đổi cơ số). Bài báo chỉ ghi “>10”, “>10²”…
 * ở những chỗ mô hình vỡ; ở đây giữ đúng chặn dưới đó.
 */
export const PROOF_PILE_PPL: readonly PerplexityPoint[] = [
  { ctxK: 8, pi: 3.50, ntk: 3.71, yarn16: 3.51, yarn32: 3.56 },
  { ctxK: 32, pi: 2.64, ntk: 2.74, yarn16: 2.65, yarn32: 2.70 },
  { ctxK: 64, pi: 100, ntk: 2.55, yarn16: 2.42, yarn32: 2.45 },
  { ctxK: 96, pi: 1000, ntk: 2.54, yarn16: 10, yarn32: 2.36 },
  { ctxK: 128, pi: 10000, ntk: 2.71, yarn16: 10, yarn32: 2.37 },
];

export const MILLION_TOKEN_RECIPES = [
  { name: 'Llama 2 (2023)', base: '10.000', ctx: '4K', tech: 'RoPE nguyên bản' },
  { name: 'YaRN (2023)', base: '10.000', ctx: '128K', tech: 'Chỉnh từng kim, học thêm 600 bước' },
  { name: 'Llama 3.1 (2024)', base: '500.000', ctx: '128K', tech: 'Nâng cơ số từ đầu, chỉnh tần số khi kéo dài' },
  { name: 'Qwen2.5-1M (2025)', base: '10.000.000', ctx: '1 triệu', tech: 'Nâng cơ số từng nấc, YaRN và chia khúc' },
] as const;
