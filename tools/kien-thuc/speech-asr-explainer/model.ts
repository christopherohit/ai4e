// Analytical & published benchmark model for Frontier LLM-based ASR (arXiv:2612.15931) & TranscribePsy2.

export interface AsrStage {
  readonly id: string;
  readonly label: string;
  readonly trainable: string;
  readonly objective: string;
  readonly relativeWerDropPct: number;
}

export const ASR_STAGES: readonly AsrStage[] = [
  { id: 'ctc', label: 'Stage 1 · CTC Pretrain', trainable: 'Acoustic Encoder', objective: 'Căn chỉnh khung âm thanh → âm vị/ký tự', relativeWerDropPct: 0 },
  { id: 'sft', label: 'Stage 2 · Adapter SFT', trainable: 'Downsampler + Projector + LLM', objective: 'Khớp không gian âm thanh vào token LLM', relativeWerDropPct: 24 },
  { id: 'grpo', label: 'Stage 3 · GRPO RL', trainable: 'LLM Decoder', objective: 'Tối ưu trực tiếp reward = −WER theo nhóm mẫu', relativeWerDropPct: 33 },
];

export interface GgufProfile {
  readonly name: string;
  readonly bits: number;
  readonly sizeMb06B: number;
  readonly sizeMb250M: number;
  readonly relativeWerPct: number;
}

/** Parameter-size scaling for TranscribePsy2-0.6B (627M) & 250M (254M) across GGUF 16-bit to 4-bit. */
export const GGUF_PROFILES: readonly GgufProfile[] = [
  { name: 'F16 (16-bit)', bits: 16, sizeMb06B: 1254, sizeMb250M: 508, relativeWerPct: 100.0 },
  { name: 'Q8_0 (8-bit)', bits: 8, sizeMb06B: 668, sizeMb250M: 271, relativeWerPct: 100.3 },
  { name: 'Q6_K (6-bit)', bits: 6, sizeMb06B: 515, sizeMb250M: 209, relativeWerPct: 101.1 },
  { name: 'Q4_K_M (4-bit)', bits: 4, sizeMb06B: 382, sizeMb250M: 155, relativeWerPct: 103.2 },
];

/** Reported TranscribePsy2 relative error reductions vs baselines (Hugging Face release, 12/2026). */
export const TRANSCRIBEPSY2_GAINS = [
  { label: '0.6B · EN vs Parakeet v3', reductionPct: 19 },
  { label: '0.6B · Multi vs Parakeet v3', reductionPct: 17 },
  { label: '0.6B · Common Voice (24)', reductionPct: 20 },
  { label: '250M · EN vs v1', reductionPct: 27 },
  { label: '250M · Multi vs v1', reductionPct: 25 },
] as const;

/** Compute transcription wall-clock seconds for `minutes` of audio at a given real-time factor (RTF). */
export function transcribeSeconds(minutes: number, realtimeFactor: number): number {
  return Number(((minutes * 60) / Math.max(1, realtimeFactor)).toFixed(3));
}
