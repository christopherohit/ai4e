// Analytical model for Speculative Decoding (Leviathan et al., arXiv:2211.17192),
// Medusa (Cai et al., arXiv:2401.10774), and EAGLE-2 (Li et al., arXiv:2406.16858).

/** Expected number of tokens generated per speculative verify cycle (Theorem 3.8, Leviathan et al. 2022). */
export function expectedTokensPerCycle(alpha: number, lookaheadK: number): number {
  const a = Math.max(0.01, Math.min(0.999, alpha));
  const K = Math.max(1, Math.round(lookaheadK));
  if (Math.abs(1 - a) < 1e-6) return K + 1;
  return (1 - a ** (K + 1)) / (1 - a);
}

/** Expected wall-time speedup factor vs vanilla autoregressive decoding (Leviathan et al., Theorem 3.8). */
export function speculativeSpeedup(alpha: number, lookaheadK: number, costRatioC: number): number {
  const expected = expectedTokensPerCycle(alpha, lookaheadK);
  const K = Math.max(1, Math.round(lookaheadK));
  const c = Math.max(0.005, costRatioC);
  return expected / (K * c + 1);
}

/** Optimal integer lookahead K in [1..12] maximizing net speedup for a given (alpha, c). */
export function optimalLookahead(alpha: number, costRatioC: number): { bestK: number; bestSpeedup: number } {
  let bestK = 1;
  let bestSpeedup = 0;
  for (let k = 1; k <= 12; k++) {
    const sp = speculativeSpeedup(alpha, k, costRatioC);
    if (sp > bestSpeedup) {
      bestSpeedup = sp;
      bestK = k;
    }
  }
  return { bestK, bestSpeedup };
}

export interface RejectionPreset {
  readonly id: 'aligned' | 'moderate' | 'divergent';
  readonly label: string;
  readonly tokens: readonly string[];
  readonly p: readonly number[]; // Target LLM distribution
  readonly q: readonly number[]; // Draft model distribution
}

export const REJECTION_PRESETS: readonly RejectionPreset[] = [
  {
    id: 'aligned',
    label: 'Khớp tốt (α = 0,88)',
    tokens: ['return', 'if', 'for', 'let', 'yield', 'raise'],
    p: [0.46, 0.22, 0.14, 0.09, 0.06, 0.03],
    q: [0.40, 0.26, 0.18, 0.07, 0.04, 0.05],
  },
  {
    id: 'moderate',
    label: 'Lệch vừa (α = 0,71)',
    tokens: ['return', 'if', 'for', 'let', 'yield', 'raise'],
    p: [0.42, 0.24, 0.15, 0.10, 0.06, 0.03],
    q: [0.22, 0.34, 0.24, 0.06, 0.03, 0.11],
  },
  {
    id: 'divergent',
    label: 'Draft lệch mạnh (α = 0,48)',
    tokens: ['return', 'if', 'for', 'let', 'yield', 'raise'],
    p: [0.48, 0.23, 0.14, 0.08, 0.05, 0.02],
    q: [0.12, 0.14, 0.38, 0.05, 0.19, 0.12],
  },
];

export interface RejectionRow {
  readonly token: string;
  readonly p: number;
  readonly q: number;
  readonly acceptProb: number; // min(1, p/q)
  readonly acceptedMass: number; // min(p, q)
  readonly residualProb: number; // norm(max(0, p - q))
  readonly finalProb: number; // min(p, q) + (1 - beta) * residualProb === p
}

export function computeRejectionAudit(presetId: RejectionPreset['id']): {
  preset: RejectionPreset;
  beta: number;
  rows: RejectionRow[];
  maxError: number;
} {
  const preset = REJECTION_PRESETS.find(x => x.id === presetId) ?? REJECTION_PRESETS[1]!;
  const minMass = preset.p.map((pi, i) => Math.min(pi, preset.q[i]!));
  const beta = minMass.reduce((a, b) => a + b, 0);
  const rawRes = preset.p.map((pi, i) => Math.max(0, pi - preset.q[i]!));
  const resSum = rawRes.reduce((a, b) => a + b, 0);

  let maxError = 0;
  const rows: RejectionRow[] = preset.tokens.map((token, i) => {
    const pi = preset.p[i]!;
    const qi = preset.q[i]!;
    const acceptProb = Math.min(1, pi / Math.max(1e-9, qi));
    const acceptedMass = Math.min(pi, qi);
    const residualProb = resSum > 1e-9 ? rawRes[i]! / resSum : 0;
    const finalProb = acceptedMass + (1 - beta) * residualProb;
    maxError = Math.max(maxError, Math.abs(finalProb - pi));
    return { token, p: pi, q: qi, acceptProb, acceptedMass, residualProb, finalProb };
  });

  return { preset, beta, rows, maxError };
}

export interface DraftTreeNode {
  readonly id: number;
  readonly parent: number | null;
  readonly depth: number;
  readonly xFrac: number;
  readonly token: string;
  readonly cumConf: number;
  readonly accepted: boolean;
}

export type TreeMode = 'static' | 'dynamic';
export type ContextRegime = 'code' | 'creative';

/**
 * Didactic 9-node verification trees comparing:
 * - Static Tree (Medusa / EAGLE-1): fixed symmetric depth-2 fanout regardless of context entropy.
 * - EAGLE-2 Dynamic Tree: adapts shape using calibrated draft confidence (deep chain on Code, wider reranked tree on Creative).
 */
export function buildDraftTree(mode: TreeMode, regime: ContextRegime): {
  nodes: readonly DraftTreeNode[];
  expectedAcceptLen: number;
  wastedNodes: number;
  speedupRef: string;
} {
  if (mode === 'static') {
    const isCode = regime === 'code';
    const nodes: DraftTreeNode[] = [
      { id: 0, parent: null, depth: 0, xFrac: 0.50, token: isCode ? 'def' : 'The', cumConf: 1.0, accepted: true },
      { id: 1, parent: 0, depth: 1, xFrac: 0.22, token: isCode ? 'fib' : 'storm', cumConf: isCode ? 0.91 : 0.44, accepted: true },
      { id: 2, parent: 0, depth: 1, xFrac: 0.50, token: isCode ? 'calc' : 'wind', cumConf: isCode ? 0.05 : 0.31, accepted: false },
      { id: 3, parent: 0, depth: 1, xFrac: 0.78, token: isCode ? 'run' : 'night', cumConf: isCode ? 0.03 : 0.16, accepted: false },
      { id: 4, parent: 1, depth: 2, xFrac: 0.12, token: isCode ? '(n' : 'broke', cumConf: isCode ? 0.86 : 0.27, accepted: true },
      { id: 5, parent: 1, depth: 2, xFrac: 0.31, token: isCode ? '(x' : 'hit', cumConf: isCode ? 0.04 : 0.11, accepted: false },
      { id: 6, parent: 2, depth: 2, xFrac: 0.46, token: isCode ? '(a' : 'blew', cumConf: isCode ? 0.03 : 0.19, accepted: false },
      { id: 7, parent: 2, depth: 2, xFrac: 0.60, token: isCode ? '(k' : 'rose', cumConf: isCode ? 0.01 : 0.08, accepted: false },
      { id: 8, parent: 3, depth: 2, xFrac: 0.80, token: isCode ? '()' : 'fell', cumConf: isCode ? 0.02 : 0.10, accepted: false },
    ];
    return {
      nodes,
      expectedAcceptLen: isCode ? 3.1 : 2.4,
      wastedNodes: isCode ? 5 : 3,
      speedupRef: isCode ? '~2,8× (bị kẹt trần độ sâu tĩnh)' : '~2,2× (phí nút vào nhánh xác suất thấp)',
    };
  }

  // EAGLE-2 Dynamic Tree
  if (regime === 'code') {
    const nodes: DraftTreeNode[] = [
      { id: 0, parent: null, depth: 0, xFrac: 0.50, token: 'def', cumConf: 1.0, accepted: true },
      { id: 1, parent: 0, depth: 1, xFrac: 0.44, token: 'fib', cumConf: 0.93, accepted: true },
      { id: 2, parent: 0, depth: 1, xFrac: 0.74, token: 'f', cumConf: 0.05, accepted: false },
      { id: 3, parent: 1, depth: 2, xFrac: 0.40, token: '(n', cumConf: 0.89, accepted: true },
      { id: 4, parent: 1, depth: 2, xFrac: 0.64, token: '(x', cumConf: 0.03, accepted: false },
      { id: 5, parent: 3, depth: 3, xFrac: 0.36, token: '):', cumConf: 0.86, accepted: true },
      { id: 6, parent: 5, depth: 4, xFrac: 0.28, token: 'if', cumConf: 0.77, accepted: true },
      { id: 7, parent: 5, depth: 4, xFrac: 0.52, token: 'a,b', cumConf: 0.11, accepted: false },
      { id: 8, parent: 6, depth: 5, xFrac: 0.28, token: 'n<=1', cumConf: 0.71, accepted: true },
    ];
    return {
      nodes,
      expectedAcceptLen: 5.4,
      wastedNodes: 1,
      speedupRef: '3,8× – 5,0× (EAGLE-2 trên HumanEval)',
    };
  }

  // EAGLE-2 Dynamic on High-Entropy Creative text: wider reranked top-k across depth 1..3
  const nodes: DraftTreeNode[] = [
    { id: 0, parent: null, depth: 0, xFrac: 0.50, token: 'The', cumConf: 1.0, accepted: true },
    { id: 1, parent: 0, depth: 1, xFrac: 0.24, token: 'storm', cumConf: 0.44, accepted: false },
    { id: 2, parent: 0, depth: 1, xFrac: 0.54, token: 'wind', cumConf: 0.34, accepted: true },
    { id: 3, parent: 0, depth: 1, xFrac: 0.82, token: 'rain', cumConf: 0.16, accepted: false },
    { id: 4, parent: 1, depth: 2, xFrac: 0.18, token: 'broke', cumConf: 0.28, accepted: false },
    { id: 5, parent: 2, depth: 2, xFrac: 0.46, token: 'carved', cumConf: 0.24, accepted: true },
    { id: 6, parent: 2, depth: 2, xFrac: 0.66, token: 'swept', cumConf: 0.14, accepted: false },
    { id: 7, parent: 5, depth: 3, xFrac: 0.38, token: 'deep', cumConf: 0.19, accepted: true },
    { id: 8, parent: 5, depth: 3, xFrac: 0.58, token: 'pale', cumConf: 0.11, accepted: false },
  ];
  return {
    nodes,
    expectedAcceptLen: 3.9,
    wastedNodes: 1,
    speedupRef: '3,05× – 3,62× (EAGLE-2 trên MT-Bench)',
  };
}

/** Computes N×N tree-masked causal attention visibility matrix: cell (i, j) is 1 iff node j is an ancestor of (or equal to) node i. */
export function buildTreeAttentionMask(nodes: readonly DraftTreeNode[]): boolean[][] {
  const n = nodes.length;
  const parentOf = new Map<number, number | null>();
  nodes.forEach(nd => parentOf.set(nd.id, nd.parent));
  const isAncestor = (childId: number, candId: number): boolean => {
    let cur: number | null = childId;
    while (cur !== null) {
      if (cur === candId) return true;
      cur = parentOf.get(cur) ?? null;
    }
    return false;
  };
  return Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => isAncestor(nodes[i]!.id, nodes[j]!.id)));
}
