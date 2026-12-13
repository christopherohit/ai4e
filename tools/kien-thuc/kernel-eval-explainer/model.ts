// Analytical evaluation model for Agentic GPU Kernel Generation ("Beyond Speedups", Auto-KForge, arXiv:2612.15895).

export interface KernelCandidate {
  readonly id: string;
  readonly name: string;
  readonly naiveSpeedup: number;
  readonly solPct: number; // % of hardware speed-of-light (bandwidth or tensor core peak)
  readonly maxAbsErrEdge: number; // numerical error under extreme/unseen production input range
  readonly shapeSol: readonly number[]; // % SOL across 6 production tensor shapes
  readonly verdict: 'reject' | 'accept';
  readonly reason: string;
}

export const SHAPES = ['B1·S128', 'B1·S4K', 'B8·S512', 'B16·S2K', 'B32·S1K', 'B64·S512'] as const;

export const CANDIDATES: readonly KernelCandidate[] = [
  {
    id: 'baseline',
    name: 'Eager PyTorch Baseline',
    naiveSpeedup: 1.0,
    solPct: 24,
    maxAbsErrEdge: 0.0001,
    shapeSol: [18, 28, 22, 31, 25, 20],
    verdict: 'reject',
    reason: 'Đúng số học nhưng lãng phí >70% băng thông HBM vì nhiều lần đọc/ghi tensor trung gian.',
  },
  {
    id: 'overfit',
    name: 'Agent Kernel · Overfit 1 Shape',
    naiveSpeedup: 3.4,
    solPct: 82,
    maxAbsErrEdge: 0.0004,
    shapeSol: [16, 19, 24, 82, 21, 18],
    verdict: 'reject',
    reason: 'Khoe "3,4× speedup" trên đúng B16·S2K, nhưng rơi tụt xuống 16–24% SOL trên mọi shape khác!',
  },
  {
    id: 'drifted',
    name: 'Agent Kernel · Sai số ngầm',
    naiveSpeedup: 3.9,
    solPct: 89,
    maxAbsErrEdge: 0.085,
    shapeSol: [74, 86, 82, 89, 85, 84],
    verdict: 'reject',
    reason: 'Nhanh nhất (89% SOL) nhưng bỏ qua phép cộng tích lũy FP32 nên sinh NaN/lệch 0,085 với input biên!',
  },
  {
    id: 'autokforge',
    name: 'Auto-KForge Production Kernel',
    naiveSpeedup: 3.2,
    solPct: 84,
    maxAbsErrEdge: 0.0006,
    shapeSol: [72, 83, 79, 86, 85, 84],
    verdict: 'accept',
    reason: 'Đạt cả 3 cổng: >70% SOL trên mọi shape, sai số biên <1e-3 (đạt production contract).',
  },
];

export const H100_ROOFLINE = {
  peakBandwidthTBps: 3.35, // HBM3 bandwidth (TB/s)
  peakComputeTflops: 989, // Dense FP16/BF16 Tensor Core peak (TFLOP/s, without 2:4 sparsity)
  ridgePoint: Number((989 / 3.35).toFixed(1)), // ~295.2 FLOPs/byte
} as const;

/** Hardware Speed-of-Light ceiling (TFLOP/s) on NVIDIA H100 SXM5 at a given arithmetic intensity (FLOPs/byte). */
export function rooflineCeilingTflops(arithmeticIntensity: number): number {
  const memBound = H100_ROOFLINE.peakBandwidthTBps * arithmeticIntensity;
  return Number(Math.min(H100_ROOFLINE.peakComputeTflops, memBound).toFixed(2));
}

export function meanCoverageSol(c: KernelCandidate): number {
  return Number((c.shapeSol.reduce((s, v) => s + v, 0) / c.shapeSol.length).toFixed(1));
}

export function minCoverageSol(c: KernelCandidate): number {
  return Math.min(...c.shapeSol);
}

export function passesProductionGate(c: KernelCandidate, tol: number, minSol = 65): boolean {
  return c.maxAbsErrEdge <= tol && minCoverageSol(c) >= minSol;
}
