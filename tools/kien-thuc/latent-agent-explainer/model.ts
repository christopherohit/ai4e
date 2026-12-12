// Data & analytical model for PLAR (arXiv:2612.15943) and Activation Contexts (arXiv:2612.15697).

export const PLAR_BENCHMARKS = [
  { name: 'Text World Model (486 tok/step)', successPct: 32, tokensPerStep: 486 },
  { name: 'Action-Only SFT', successPct: 49, tokensPerStep: 1 },
  { name: 'PLAR (10 latents/step)', successPct: 60, tokensPerStep: 10 },
  { name: 'PLAR + RL (Hard Puzzles)', successPct: 67, tokensPerStep: 10 },
] as const;

export const MEMORY_PUZZLE_DELTA = {
  baseline: 34,
  withMemoryLatents: 72,
} as const;

export const ACTIVATION_CONTEXT_BENCH = {
  longHealthFullTextPct: 79.5,
  longHealth10xTrainedPct: 81.5,
  cartridgesBaselinePct: 69.0,
  resumeSpeedupVsText: 5.6,
  retrievalTokenSavingMin: 9,
  retrievalTokenSavingMax: 19,
  deepMathTextPct: 76.85,
  deepMathActivationPct: 86.6,
} as const;

export function totalTrajectoryTokens(steps: number, tokensPerStep: number): number {
  return steps * tokensPerStep;
}
