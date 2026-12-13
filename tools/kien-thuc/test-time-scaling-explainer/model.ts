// Analytical simulation model for Test-Time Compute Scaling (Snell et al., arXiv:2408.03314),
// Process Reward Models (Lightman et al., arXiv:2305.20050), and GRPO (DeepSeek-R1, arXiv:2501.12948).

export type Difficulty = 'easy' | 'medium' | 'hard';

export interface DifficultyProfile {
  readonly id: Difficulty;
  readonly label: string;
  readonly basePass1: number;
  readonly ormGain: number;
  readonly prmGain: number;
  readonly optimalMethod: string;
  readonly overthinkKnee: number;
}

export const DIFFICULTIES: readonly DifficultyProfile[] = [
  {
    id: 'easy',
    label: 'Dễ (Level 1–2)',
    basePass1: 0.78,
    ormGain: 0.14,
    prmGain: 0.15,
    optimalMethod: 'Best-of-N / Sửa tuần tự ngắn',
    overthinkKnee: 750,
  },
  {
    id: 'medium',
    label: 'Trung bình (Level 3–4)',
    basePass1: 0.44,
    ormGain: 0.27,
    prmGain: 0.39,
    optimalMethod: 'PRM Beam Search (cân bằng FLOPs)',
    overthinkKnee: 3200,
  },
  {
    id: 'hard',
    label: 'Khó (Level 5 / AIME)',
    basePass1: 0.15,
    ormGain: 0.24,
    prmGain: 0.46,
    optimalMethod: 'PRM Beam Search + Lookahead sâu',
    overthinkKnee: 7600,
  },
];

export function getDifficulty(id: Difficulty): DifficultyProfile {
  return DIFFICULTIES.find(d => d.id === id) ?? DIFFICULTIES[1]!;
}

/**
 * Calibrated accuracy (%) as a function of test-time sample budget N (1..64) and difficulty.
 * Captures the empirical crossover from Snell et al. (2024):
 * - On Easy queries, Majority Voting / Best-of-N saturate quickly and beat heavy tree search per FLOP.
 * - On Medium/Hard queries, PRM Beam Search extracts >4x compute efficiency over Best-of-N.
 */
export function testTimeAccuracy(method: 'majority' | 'orm' | 'prm', budgetN: number, diff: Difficulty): number {
  const d = getDifficulty(diff);
  const n = Math.max(1, Math.min(64, budgetN));
  const logN = Math.log2(n);
  const maxLog = Math.log2(64); // 6
  const frac = logN / maxLog;

  if (method === 'majority') {
    // Majority voting saturates early and suffers when systematic errors dominate on Hard problems.
    const cap = diff === 'easy' ? 0.945 : diff === 'medium' ? 0.67 : 0.34;
    const rate = diff === 'easy' ? 1.05 : diff === 'medium' ? 0.72 : 0.52;
    const acc = d.basePass1 + (cap - d.basePass1) * (1 - Math.exp(-rate * logN));
    return Number((Math.min(0.98, acc) * 100).toFixed(1));
  }

  if (method === 'orm') {
    // Best-of-N with Outcome Reward Model beats majority voting, but plateaus once generator rarely hits valid full trajectories.
    const rate = diff === 'easy' ? 1.15 : diff === 'medium' ? 0.68 : 0.44;
    const acc = d.basePass1 + d.ormGain * (1 - Math.exp(-rate * logN)) + 0.015 * frac;
    return Number((Math.min(0.975, acc) * 100).toFixed(1));
  }

  // PRM Beam Search: slight overhead at N=1..2 on easy problems, dominant scaling on medium/hard problems.
  if (diff === 'easy') {
    const acc = d.basePass1 - 0.01 + d.prmGain * (1 - Math.exp(-0.92 * logN));
    return Number((Math.min(0.968, acc) * 100).toFixed(1));
  }
  const rate = diff === 'medium' ? 0.88 : 0.66;
  const acc = d.basePass1 + d.prmGain * (1 - Math.exp(-rate * logN)) + (diff === 'hard' ? 0.03 * frac : 0.01 * frac);
  return Number((Math.min(0.96, acc) * 100).toFixed(1));
}

/** Equivalent Best-of-N sample count needed to match PRM Beam Search accuracy at budget N. */
export function prmComputeEfficiencyFactor(budgetN: number, diff: Difficulty): number {
  if (diff === 'easy' || budgetN <= 2) return 1.0;
  const target = testTimeAccuracy('prm', budgetN, diff);
  // Solve for N_orm that reaches the same accuracy (extrapolated beyond 64 to quantify Snell et al.'s >4x gain).
  let lo = budgetN;
  let hi = budgetN * 16;
  const d = getDifficulty(diff);
  const rate = diff === 'medium' ? 0.68 : 0.44;
  const ormAt = (nVal: number) => {
    const ln = Math.log2(Math.max(1, nVal));
    return (d.basePass1 + d.ormGain * (1 - Math.exp(-rate * ln)) + 0.015 * Math.min(1.6, ln / 6)) * 100;
  };
  for (let i = 0; i < 20; i++) {
    const mid = (lo + hi) / 2;
    if (ormAt(mid) < target) lo = mid;
    else hi = mid;
  }
  return Number(Math.max(1.0, Math.min(8.5, hi / budgetN)).toFixed(1));
}

export interface SearchNode {
  readonly id: string;
  readonly depth: number;
  readonly parent: string | null;
  readonly xFrac: number;
  readonly label: string;
  readonly prmScore: number;
  readonly ormLeafScore?: number;
  readonly prunedByPrm: boolean;
  readonly onWinningPath: boolean;
}

/** Fixed didactic math reasoning tree illustrating step-level PRM pruning vs leaf-only ORM scoring. */
export const PRM_SEARCH_TREE: readonly SearchNode[] = [
  { id: 'r', depth: 0, parent: null, xFrac: 0.50, label: 'Đề: tìm x² + 1/x²', prmScore: 0.96, prunedByPrm: false, onWinningPath: true },

  // Depth 1: 3 candidate first steps
  { id: 'a1', depth: 1, parent: 'r', xFrac: 0.19, label: 'B1: bình phương sai dấu', prmScore: 0.21, prunedByPrm: true, onWinningPath: false },
  { id: 'a2', depth: 1, parent: 'r', xFrac: 0.50, label: 'B1: đặt u = x + 1/x', prmScore: 0.93, prunedByPrm: false, onWinningPath: true },
  { id: 'a3', depth: 1, parent: 'r', xFrac: 0.81, label: 'B1: quy đồng bậc 4', prmScore: 0.64, prunedByPrm: false, onWinningPath: false },

  // Depth 2: children (a1 is pruned by PRM so ORM still wastes rollouts underneath!)
  { id: 'b1', depth: 2, parent: 'a1', xFrac: 0.11, label: 'B2: u² + 2 = 9 (lệch)', prmScore: 0.14, prunedByPrm: true, onWinningPath: false },
  { id: 'b2', depth: 2, parent: 'a1', xFrac: 0.27, label: 'B2: rút gọn sai nghiệm', prmScore: 0.11, prunedByPrm: true, onWinningPath: false },
  { id: 'b3', depth: 2, parent: 'a2', xFrac: 0.42, label: 'B2: x²+1/x² = u²−2', prmScore: 0.95, prunedByPrm: false, onWinningPath: true },
  { id: 'b4', depth: 2, parent: 'a2', xFrac: 0.58, label: 'B2: x²+1/x² = u²+2', prmScore: 0.18, prunedByPrm: true, onWinningPath: false },
  { id: 'b5', depth: 2, parent: 'a3', xFrac: 0.74, label: 'B2: tách nhân tử dài', prmScore: 0.58, prunedByPrm: false, onWinningPath: false },
  { id: 'b6', depth: 2, parent: 'a3', xFrac: 0.89, label: 'B2: nhầm hệ số 2x²', prmScore: 0.19, prunedByPrm: true, onWinningPath: false },

  // Depth 3: final leaf answers
  { id: 'c1', depth: 3, parent: 'b1', xFrac: 0.11, label: 'Đáp án: 7 (Sai)', prmScore: 0.12, ormLeafScore: 0.18, prunedByPrm: true, onWinningPath: false },
  { id: 'c2', depth: 3, parent: 'b2', xFrac: 0.27, label: 'Đáp án: 11 (Sai)', prmScore: 0.09, ormLeafScore: 0.15, prunedByPrm: true, onWinningPath: false },
  { id: 'c3', depth: 3, parent: 'b3', xFrac: 0.42, label: 'Đáp án: 23 ✓', prmScore: 0.97, ormLeafScore: 0.94, prunedByPrm: false, onWinningPath: true },
  { id: 'c4', depth: 3, parent: 'b4', xFrac: 0.58, label: 'Đáp án: 27 (Sai)', prmScore: 0.15, ormLeafScore: 0.31, prunedByPrm: true, onWinningPath: false },
  { id: 'c5', depth: 3, parent: 'b5', xFrac: 0.74, label: 'Đáp án: 23 ✓ (dài)', prmScore: 0.71, ormLeafScore: 0.88, prunedByPrm: false, onWinningPath: false },
  { id: 'c6', depth: 3, parent: 'b6', xFrac: 0.89, label: 'Đáp án: 19 (Sai)', prmScore: 0.16, ormLeafScore: 0.22, prunedByPrm: true, onWinningPath: false },
];

export interface GrpoSample {
  readonly index: number;
  readonly reward: number;
  readonly advantage: number;
  readonly outcome: 'pass' | 'partial' | 'fail';
}

/** Deterministic rollout rewards for group size G (4..16) and their GRPO group-relative advantages A_i = (r_i - mu) / (sigma + eps). */
export function grpoGroupStats(groupSize: number): {
  samples: GrpoSample[];
  mean: number;
  std: number;
  ppoMemoryGB: number;
  grpoMemoryGB: number;
  memoryReductionPct: number;
} {
  const G = Math.max(4, Math.min(16, Math.round(groupSize)));
  // Verifiable rule-based rewards: 1.0 (correct answer + valid format), 0.15 (format ok, wrong answer), 0.0 (fail)
  const pattern = [1.0, 0.0, 1.0, 0.15, 0.0, 1.0, 0.15, 0.0, 1.0, 0.0, 0.15, 1.0, 0.0, 1.0, 0.0, 0.15];
  const rewards = pattern.slice(0, G);
  const mean = rewards.reduce((a, b) => a + b, 0) / G;
  const variance = rewards.reduce((a, r) => a + (r - mean) ** 2, 0) / G;
  const std = Math.sqrt(variance);
  const eps = 1e-4;
  const samples: GrpoSample[] = rewards.map((r, i) => ({
    index: i + 1,
    reward: r,
    advantage: Number(((r - mean) / (std + eps)).toFixed(2)),
    outcome: r >= 0.9 ? 'pass' : r > 0.05 ? 'partial' : 'fail',
  }));

  // Reference 7B model in BF16 + FP32 AdamW states:
  // PPO trains BOTH Policy (112 GB) + Critic (112 GB) + frozen Ref (14 GB) + Reward model (14 GB) = 252 GB.
  // GRPO trains Policy (112 GB) + frozen Ref (14 GB) + rule-based verifier (0 GB) + tiny KV overhead per group (~0.9 GB/rollout).
  const ppoMemoryGB = 252;
  const grpoMemoryGB = Number((126 + G * 0.45).toFixed(1));
  const memoryReductionPct = Number((((ppoMemoryGB - grpoMemoryGB) / ppoMemoryGB) * 100).toFixed(1));

  return {
    samples,
    mean: Number(mean.toFixed(2)),
    std: Number(std.toFixed(2)),
    ppoMemoryGB,
    grpoMemoryGB,
    memoryReductionPct,
  };
}

/**
 * Models thinking-token accuracy vs CoT length (128..8192 tokens).
 * Reflects R1-Zero / o1 empirical curves:
 * - Hard math (AIME): monotonic logarithmic climb up to ~8k tokens.
 * - Medium math: fast climb up to ~2.5k tokens then flat saturation.
 * - Easy queries: peaks early (~500–800 tokens), then degrades from overthinking / self-doubt loops!
 */
export function thinkingTokenAccuracy(tokens: number, diff: Difficulty): number {
  const L = Math.max(128, Math.min(8192, tokens));
  const logL = Math.log2(L / 128); // 0 .. 6

  if (diff === 'easy') {
    const rise = 78 + 17.5 * (1 - Math.exp(-1.25 * logL));
    // Overthinking penalty beyond ~750 tokens (logL > 2.55)
    const excess = Math.max(0, logL - 2.55);
    const overthinkDrop = 2.6 * excess * excess * 0.48;
    return Number(Math.max(60, Math.min(97, rise - overthinkDrop)).toFixed(1));
  }

  if (diff === 'medium') {
    const rise = 44 + 44 * (1 - Math.exp(-0.72 * logL));
    const excess = Math.max(0, logL - 4.7);
    const mildDrop = 0.85 * excess * excess;
    return Number(Math.min(92, rise - mildDrop).toFixed(1));
  }

  // Hard (AIME-class): strong steady benefit from deeper reflection & backtracking
  const rise = 15 + 68 * (1 - Math.exp(-0.46 * logL));
  return Number(Math.min(86, rise).toFixed(1));
}
