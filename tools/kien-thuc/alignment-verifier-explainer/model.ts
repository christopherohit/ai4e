// Model for Anthropic pretraining misalignment (2026), VeriTune (arXiv:2612.15841), and Scalar RM conflict correction (arXiv:2612.16238).

export const VERITUNE_RESULTS = [
  { label: 'Large Benchmark Pass Rate', passRatePct: 96.0 },
  { label: 'VerilogEval Pass Rate', passRatePct: 98.7 },
] as const;

export interface RmResponseScore {
  readonly label: string;
  readonly isCorrect: boolean;
  readonly stylePolish: number; // 0..10
  readonly correctness: number; // 0..10
}

export const SAMPLE_RESPONSES: readonly [RmResponseScore, RmResponseScore] = [
  { label: 'A: Văn mượt, trình bày đẹp (nhưng SAI)', isCorrect: false, stylePolish: 9.2, correctness: 1.5 },
  { label: 'B: Ngắn, thô (nhưng ĐÚNG)', isCorrect: true, stylePolish: 3.1, correctness: 9.6 },
];

/** Scalar RM puts excessive weight on style when uncalibrated; post-hoc fixes shift weight back onto correctness. */
export function rmScore(resp: RmResponseScore, mode: 'uncalibrated' | 'weight-edit' | 'score-probe', styleBias = 0.72): number {
  if (mode === 'uncalibrated') {
    return Number((styleBias * resp.stylePolish + (1 - styleBias) * resp.correctness).toFixed(2));
  }
  if (mode === 'weight-edit') {
    return Number((0.24 * resp.stylePolish + 0.76 * resp.correctness).toFixed(2));
  }
  return Number((0.12 * resp.stylePolish + 0.88 * resp.correctness).toFixed(2));
}

export function poisoningSuccess(poisonDocs: number): number {
  // Souly et al. 2025 / Anthropic 2026 highlight ~250 poisoned docs suffice regardless of model size.
  return Math.min(99, Math.round(100 * (1 - Math.exp(-poisonDocs / 75))));
}
