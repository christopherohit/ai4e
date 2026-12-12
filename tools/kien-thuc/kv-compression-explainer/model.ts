// Pure mathematical and benchmark data model for cross-layer KV cache compression ("Healing", arXiv:2612.15818).

export interface KvProfile {
  readonly label: string;
  readonly ratio: number;
  readonly longBenchPct: number;
  readonly multiDocDropPts: number;
  readonly slowdownMin: number;
  readonly slowdownMax: number;
}

/** Reported LongBench retention and decode slowdown trade-offs from Healing (arXiv:2612.15818). */
export const HEALING_PROFILES: readonly KvProfile[] = [
  { label: 'Full KV (1×)', ratio: 1, longBenchPct: 100.0, multiDocDropPts: 0, slowdownMin: 1.0, slowdownMax: 1.0 },
  { label: 'Prior Best (20×)', ratio: 20, longBenchPct: 95.8, multiDocDropPts: 2.0, slowdownMin: 1.3, slowdownMax: 1.5 },
  { label: 'Healing (27×)', ratio: 27, longBenchPct: 97.7, multiDocDropPts: 2.2, slowdownMin: 1.6, slowdownMax: 1.9 },
  { label: 'Healing (47×)', ratio: 47, longBenchPct: 96.9, multiDocDropPts: 8.5, slowdownMin: 1.8, slowdownMax: 2.3 },
];

/** Llama-3.1-8B baseline KV size per token (fp16): 2 * 32 layers * 8 KV heads * 128 head_dim * 2 bytes = 131,072 bytes = 128 KB/token. */
export const LLAMA_8B_KV_BYTES_PER_TOKEN = 2 * 32 * 8 * 128 * 2;

export function kvMemoryGb(tokens: number, ratio: number, bytesPerToken = LLAMA_8B_KV_BYTES_PER_TOKEN): number {
  return (tokens * bytesPerToken) / ratio / 1e9;
}

export function blockCompressionRatio(blockLayers: number, latentDim: number, kvDimPerLayer = 2 * 8 * 128): number {
  return (blockLayers * kvDimPerLayer) / Math.max(1, latentDim);
}

/** Analytical decode latency multiplier calibrated to Healing's 1.6x-2.3x range under on-the-fly reconstruction. */
export function estimatedSlowdown(ratio: number, decodeBoundWeight = 0.5): number {
  if (ratio <= 1) return 1.0;
  // Matches observed ~1.4x around 20x and ~1.6x-2.3x around 27x-47x compression.
  const baseOverhead = 1 + 0.095 * Math.sqrt(ratio) * (0.75 + 0.7 * decodeBoundWeight);
  return Math.min(2.35, Math.max(1.0, Number(baseOverhead.toFixed(2))));
}
