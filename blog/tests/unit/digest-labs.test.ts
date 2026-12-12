import { describe, expect, it } from 'vitest';
import { blockCompressionRatio, estimatedSlowdown, kvMemoryGb, LLAMA_8B_KV_BYTES_PER_TOKEN } from '../../../tools/kien-thuc/kv-compression-explainer/model';
import { adapterOverheadPct, residualErrorTrace } from '../../../tools/kien-thuc/looped-llm-explainer/model';
import { MEMORY_PUZZLE_DELTA, totalTrajectoryTokens } from '../../../tools/kien-thuc/latent-agent-explainer/model';
import { poisoningSuccess, rmScore, SAMPLE_RESPONSES } from '../../../tools/kien-thuc/alignment-verifier-explainer/model';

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
});
