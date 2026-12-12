// Mathematical & Digest-reported benchmark model for LoopBit (arXiv:2612.15928).

export interface LoopStage {
  readonly name: string;
  readonly sizeGb: number;
  readonly coreDelta: number;
  readonly aimeDelta: number;
  readonly agenticDelta: number;
}

/** Reported progression on Qwen3.5-4B from LoopBit (arXiv:2612.15928). */
export const LOOPBIT_STAGES: readonly LoopStage[] = [
  { name: 'BF16 Gốc', sizeGb: 8.38, coreDelta: 0, aimeDelta: 0, agenticDelta: 0 },
  { name: 'Ternary Unlooped', sizeGb: 1.30, coreDelta: 0, aimeDelta: 0, agenticDelta: 0 },
  { name: 'LoopBit Distill', sizeGb: 1.42, coreDelta: 1.9, aimeDelta: 3.8, agenticDelta: 2.0 },
  { name: '+ Loop-Only RL', sizeGb: 1.42, coreDelta: 4.0, aimeDelta: 10.3, agenticDelta: 9.0 }, // +2.1 core, +6.5 AIME, +7.0 agentic on top of Distill
];

/** Synthetic quantization residual decay across n loops with low-rank rank-r correction factor rho. */
export function residualErrorTrace(loops: number, rank: number): number[] {
  const rho = Math.min(0.82, 0.25 + rank * 0.008);
  const errs = [1.0];
  for (let i = 1; i <= loops; i++) {
    errs.push(Number((errs[i - 1] * (1 - rho)).toFixed(4)));
  }
  return errs;
}

export function adapterOverheadPct(loops: number, rank: number, hidden = 2560): number {
  return Number((((loops * 2 * rank * hidden) / (hidden * hidden)) * 100).toFixed(2));
}
