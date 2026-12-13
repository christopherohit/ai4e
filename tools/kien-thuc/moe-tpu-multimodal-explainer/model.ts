// Analytical model for Ai2+Google Cloud Olmo MoE (3,072 TPU v4), NVIDIA Nemotron 72 Open Datasets,
// and Qwen-SVG unified code + MDCT audio representation (December 2026).

export const OLMO_MOE = {
  totalParamsB: 72.6,
  activeParamsB: 4.1,
  denseBaselineB: 32.0,
  routedExperts: 256,
  activeRouted: 8,
  sharedExperts: 1,
  hybridLinearPerBlock: 7,
  hybridFullPerBlock: 1,
  tpuChips: 3072,
  hosts: 768,
  tokensT: 14.0,
  days: 17.8,
  wallClockHours: 422,
  efficiencyPct: 96.3,
  computeSavingsPct: 70,
} as const;

export interface NemotronCorpusSlice {
  readonly id: string;
  readonly label: string;
  readonly tokensT: number;
  readonly role: string;
}

export interface NemotronProfile {
  readonly id: 'ultra' | 'super' | 'stages';
  readonly name: string;
  readonly totalT: number;
  readonly opennessScore: number;
  readonly slices: readonly NemotronCorpusSlice[];
}

export const NEMOTRON_PROFILES: readonly NemotronProfile[] = [
  {
    id: 'ultra',
    name: 'Nemotron 3 Ultra (~20T)',
    totalT: 20.0,
    opennessScore: 83,
    slices: [
      { id: 'cc', label: 'Nemotron-CC (Web lọc)', tokensT: 9.1, role: 'Kiến thức nền tiếng Anh từ Common Crawl' },
      { id: 'code', label: 'Pretraining-Code', tokensT: 3.4, role: 'GitHub tuyển chọn + code tổng hợp' },
      { id: 'math', label: 'Nemotron-CC-Math', tokensT: 2.6, role: 'Toán học & chuỗi chứng minh từng bước' },
      { id: 'stem', label: 'STEM & Scientific', tokensT: 2.4, role: 'Bài báo khoa học, lập trình khoa học' },
      { id: 'synth', label: 'Synthetic & Law/Multi', tokensT: 2.5, role: 'Diễn đạt lại web + đa ngôn ngữ + luật' },
    ],
  },
  {
    id: 'super',
    name: 'Nemotron 3 Nano/Super (~25T)',
    totalT: 25.0,
    opennessScore: 83,
    slices: [
      { id: 'cc', label: 'Nemotron-CC (Web lọc)', tokensT: 11.2, role: 'Web text chất lượng cao đã khử trùng lặp' },
      { id: 'code', label: 'Pretraining-Code', tokensT: 4.5, role: 'Mã nguồn đa ngôn ngữ + tổng hợp' },
      { id: 'math', label: 'Nemotron-CC-Math', tokensT: 3.3, role: 'Toán chuyên sâu tăng năng lực suy luận' },
      { id: 'stem', label: 'STEM & Scientific', tokensT: 3.1, role: 'Khoa học tự nhiên, kỹ thuật & tài liệu' },
      { id: 'synth', label: 'Synthetic & Law/Multi', tokensT: 2.9, role: 'Dữ liệu tổng hợp đẩy nhanh hội tụ tới 4×' },
    ],
  },
  {
    id: 'stages',
    name: '3 Tầng (72 HF Datasets)',
    totalT: 72,
    opennessScore: 83,
    slices: [
      { id: 'pre', label: 'Pretraining (Nền tảng)', tokensT: 42, role: '20–25T tokens: Web, Code, Math, STEM, Law' },
      { id: 'sft', label: 'Post-Training SFT', tokensT: 20, role: 'Chat, Agentic tool use, SWE, Safety, Multi' },
      { id: 'rl', label: 'RL (NeMo Gym)', tokensT: 10, role: 'Unit-test verifier cho code & schema tool call' },
    ],
  },
];

export const MDCT_COEFFS: readonly number[] = [
  0.86, -0.54, 0.42, 0.31, -0.27, 0.21, -0.18, 0.14,
  -0.11, 0.09, -0.07, 0.06, -0.05, 0.04, -0.03, 0.025,
];

/** Active parameter estimate (B) when sweeping top-k routed experts out of 256 (calibrated to 4.1B at k=8). */
export function activeParamsForTopK(topK: number): number {
  const k = Math.max(1, Math.min(32, topK));
  const backboneAndSharedB = 1.94; // embeddings + attention + 1 shared expert
  const perRoutedExpertB = (OLMO_MOE.activeParamsB - backboneAndSharedB) / OLMO_MOE.activeRouted;
  return Number((backboneAndSharedB + k * perRoutedExpertB).toFixed(2));
}

/** Approximate training compute savings (%) compared with a 32B dense baseline. */
export function computeSavingsVsDense32B(topK: number): number {
  const active = activeParamsForTopK(topK);
  // Accounting for router/all-to-all overhead + 7:1 hybrid linear attention savings (~70% at k=8)
  const effectiveRatio = (active / OLMO_MOE.denseBaselineB) * 2.34;
  return Number(Math.max(0, Math.min(92, (1 - effectiveRatio) * 100)).toFixed(1));
}

/** Estimated wall-clock days to pretrain 14T tokens on a given TPU v4 chip count (calibrated to 17.8d at 3,072 chips). */
export function tpuWallClockDays(chips: number): number {
  const c = Math.max(128, Math.min(4096, chips));
  // Mild scaling penalty at higher chip counts anchored at 96.3% efficiency @ 3,072 chips
  const effScale = 1 - 0.037 * (c / OLMO_MOE.tpuChips);
  const refEff = 1 - 0.037;
  const days = OLMO_MOE.days * (OLMO_MOE.tpuChips / c) * (refEff / effScale);
  return Number(days.toFixed(1));
}

/** Reconstruct a normalized audio sample using Inverse MDCT over the first `numCoeffs` quantized `<cosine>` terms. */
export function reconstructMdctSample(n: number, frameLen: number, numCoeffs: number, withBandNoise: boolean): number {
  const K = Math.max(1, Math.min(MDCT_COEFFS.length, numCoeffs));
  let sum = 0;
  for (let k = 0; k < K; k++) {
    sum += MDCT_COEFFS[k]! * Math.cos((Math.PI / frameLen) * (n + 0.5 + frameLen / 2) * (k + 0.5));
  }
  if (withBandNoise) {
    // Deterministic pseudo-noise representing `<band>` high-frequency envelope texture
    const grain = Math.sin(n * 19.37 + 1.1) * Math.cos(n * 7.91) * 0.065;
    sum += grain;
  }
  return sum;
}

/** Cosine similarity / correlation proxy (%) between K-term MDCT reconstruction and full 16-term reference. */
export function mdctFidelityPct(numCoeffs: number, withBandNoise: boolean): number {
  const N = 64;
  let dot = 0, normA = 0, normB = 0;
  for (let n = 0; n < N; n++) {
    const ref = reconstructMdctSample(n, N, MDCT_COEFFS.length, true);
    const est = reconstructMdctSample(n, N, numCoeffs, withBandNoise);
    dot += ref * est;
    normA += ref * ref;
    normB += est * est;
  }
  if (normA === 0 || normB === 0) return 0;
  return Number(Math.max(0, Math.min(100, (dot / Math.sqrt(normA * normB)) * 100)).toFixed(1));
}
