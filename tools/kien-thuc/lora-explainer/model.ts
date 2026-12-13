// Data model for LoRA & PEFT family lab backed by real NVIDIA L4 fine-tuning runs (scripts/llm-bake/lora.py).
import raw from './data/lora.json';

export interface EvalPoint {
  step: number;
  accuracy: number;
}

export interface LoraRun {
  name: string;
  trainable: number;
  total: number;
  lr: number;
  losses: number[];
  evals: EvalPoint[];
  seconds: number;
  spectrum: number[] | null;
}

export const LORA = raw as unknown as {
  model: string;
  device: string;
  task: string;
  steps: number;
  batch: number;
  evalN: number;
  targets: string[];
  examples: [string, number][];
  results: LoraRun[];
};

/** Parameter count for low-rank update B(d×r) · A(r×k) vs full matrix d×k. */
export function lowRankParams(d: number, k: number, r: number): { full: number; adapter: number; ratioPct: number } {
  const full = d * k;
  const adapter = r * (d + k);
  return { full, adapter, ratioPct: Number(((adapter / full) * 100).toFixed(3)) };
}

/** Moving-average smoother for noisy mini-batch training losses. */
export function smoothLosses(values: number[], window = 7): number[] {
  return values.map((_, i) => {
    const start = Math.max(0, i - window + 1);
    let sum = 0;
    for (let j = start; j <= i; j++) sum += values[j];
    return sum / (i - start + 1);
  });
}

export function bestAccuracy(run: LoraRun): number {
  return Math.max(...run.evals.map(e => e.accuracy));
}

export function finalAccuracy(run: LoraRun): number {
  return run.evals[run.evals.length - 1]!.accuracy;
}

export function trainablePct(run: LoraRun): number {
  return (run.trainable / run.total) * 100;
}
