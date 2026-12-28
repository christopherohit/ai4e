import { describe, expect, it } from 'vitest';
import { blockCompressionRatio, estimatedSlowdown, kvMemoryGb, LLAMA_8B_KV_BYTES_PER_TOKEN } from '../../../tools/kien-thuc/kv-compression-explainer/model';
import { adapterOverheadPct, residualErrorTrace } from '../../../tools/kien-thuc/looped-llm-explainer/model';
import { MEMORY_PUZZLE_DELTA, totalTrajectoryTokens } from '../../../tools/kien-thuc/latent-agent-explainer/model';
import { poisoningSuccess, rmScore, SAMPLE_RESPONSES } from '../../../tools/kien-thuc/alignment-verifier-explainer/model';
import { bestAccuracy, finalAccuracy, LORA, lowRankParams } from '../../../tools/kien-thuc/lora-explainer/model';
import { GGUF_PROFILES, transcribeSeconds } from '../../../tools/kien-thuc/speech-asr-explainer/model';
import { CANDIDATES, H100_ROOFLINE, minCoverageSol, passesProductionGate, rooflineCeilingTflops } from '../../../tools/kien-thuc/kernel-eval-explainer/model';
import { BINS, HOURS, REAL, TOY, glances, imdct, loud, pitch, render, saved, work } from '../../../tools/kien-thuc/moe-tpu-multimodal-explainer/model';

describe('digest 11/12/2026 explainers', () => {
  it('computes cross-layer KV memory and slowdown curves cleanly', () => {
    expect(kvMemoryGb(1_000_000, 1, LLAMA_8B_KV_BYTES_PER_TOKEN)).toBeCloseTo(131.072, 2);
    expect(kvMemoryGb(1_000_000, 47, LLAMA_8B_KV_BYTES_PER_TOKEN)).toBeLessThan(3.0);
    expect(blockCompressionRatio(16, 768)).toBeGreaterThan(40);
    expect(estimatedSlowdown(1)).toBe(1.0);
    expect(estimatedSlowdown(47)).toBeGreaterThan(1.5);
  });

  it('reduces quantization residual monotonically over LoopBit passes with small adapter overhead', () => {
    const trace = residualErrorTrace(4, 32);
    expect(trace).toHaveLength(5);
    for (let i = 1; i < trace.length; i++) expect(trace[i]).toBeLessThan(trace[i - 1]);
    expect(adapterOverheadPct(3, 32)).toBeLessThan(10);
  });

  it('tracks latent token savings and memory improvement from PLAR', () => {
    expect(totalTrajectoryTokens(20, 10)).toBe(200);
    expect(totalTrajectoryTokens(20, 486)).toBe(9720);
    expect(MEMORY_PUZZLE_DELTA.withMemoryLatents).toBeGreaterThan(MEMORY_PUZZLE_DELTA.baseline * 2);
  });

  it('captures RM style-vs-correctness inversion and post-hoc fixes', () => {
    const [wrongPolished, rightPlain] = SAMPLE_RESPONSES;
    expect(rmScore(wrongPolished, 'uncalibrated')).toBeGreaterThan(rmScore(rightPlain, 'uncalibrated'));
    expect(rmScore(rightPlain, 'weight-edit')).toBeGreaterThan(rmScore(wrongPolished, 'weight-edit'));
    expect(rmScore(rightPlain, 'score-probe')).toBeGreaterThan(rmScore(wrongPolished, 'score-probe'));
    expect(poisoningSuccess(250)).toBeGreaterThan(90);
  });

  it('verifies measured NVIDIA L4 LoRA/PEFT runs and low-rank parameter savings', () => {
    expect(LORA.results).toHaveLength(10);
    expect(lowRankParams(4096, 4096, 8).ratioPct).toBeLessThan(0.5);
    const vera = LORA.results.find(r => r.name.startsWith('VeRA'))!;
    const qlora = LORA.results.find(r => r.name.startsWith('QLoRA'))!;
    expect(vera.trainable).toBeLessThan(100_000);
    expect(finalAccuracy(vera)).toBeGreaterThanOrEqual(0.93);
    expect(bestAccuracy(qlora)).toBeGreaterThan(qlora.evals[0]!.accuracy + 0.3);
  });

  it('computes TranscribePsy2 17,000x real-time duration and GGUF size reduction', () => {
    expect(transcribeSeconds(600, 17000)).toBeCloseTo(2.118, 2);
    expect(GGUF_PROFILES[3]!.sizeMb06B).toBeLessThan(GGUF_PROFILES[0]!.sizeMb06B / 3);
  });

  it('rejects overfit or numerically drifted kernels while accepting Auto-KForge production kernels', () => {
    const overfit = CANDIDATES.find(c => c.id === 'overfit')!;
    const drifted = CANDIDATES.find(c => c.id === 'drifted')!;
    const prod = CANDIDATES.find(c => c.id === 'autokforge')!;
    expect(passesProductionGate(overfit, 1e-3)).toBe(false);
    expect(passesProductionGate(drifted, 1e-3)).toBe(false);
    expect(passesProductionGate(prod, 1e-3)).toBe(true);
    expect(minCoverageSol(prod)).toBeGreaterThanOrEqual(70);
    expect(H100_ROOFLINE.ridgePoint).toBeCloseTo(295.2, 0);
    expect(rooflineCeilingTflops(10)).toBeCloseTo(33.5, 1);
    expect(rooflineCeilingTflops(500)).toBe(989);
  });

  it('tính công huấn luyện, chú ý lai và phép biến đổi cosine ngược như trong bài', () => {
    expect(work(TOY[0])).toBe(2400); expect(work(TOY[1])).toBe(360); expect(saved(TOY)).toBeCloseTo(0.85);
    expect(saved(REAL)).toBeCloseTo(0.674, 3);
    expect(glances(10)).toEqual({ full: 800, hybrid: 240 });
    expect(HOURS.train + HOURS.check + HOURS.restart).toBeCloseTo(421.9);
    expect([0, 1, 2, 3].map((n) => Number(imdct([2, 0], n).toFixed(4)))).toEqual([0.7654, -0.7654, -1.8478, -1.8478]);
    expect([0, 1, 2, 3].map((n) => Number(imdct([2, 1], n).toFixed(4)))).toEqual([-0.1585, 0.1585, -2.2304, -2.2304]);
    expect(loud(9)).toBe(1); expect(loud(-3)).toBeCloseTo(-1 / 9); expect(pitch(BINS[2])).toBeCloseTo(257.8, 1);
    const sound = render([4, 0, 2, 0, 0, 1, 0, 0], 4); expect(Math.max(...sound)).toBeLessThanOrEqual(1); expect(Math.max(...sound)).toBeGreaterThan(0.1);
  });
});
