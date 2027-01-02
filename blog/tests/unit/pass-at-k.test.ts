import { describe, expect, it } from 'vitest';
import { FAST, STRONG_PASS1, breakEven, count, meanAt, meanHat, naive, passAt, passHat, withJudge } from '../../../tools/kien-thuc/pass-at-k-explainer/model';

const round = (value: number) => Math.round(value * 1000) / 1000;

describe('hình pass@k', () => {
  it('cho đúng những con số bài viết nhắc tới', () => {
    expect(FAST.map(count)).toEqual([5, 3, 1, 1, 0]);
    expect([1, 2, 3, 4, 5].map((k) => round(meanAt(FAST, k)))).toEqual([0.4, 0.54, 0.64, 0.72, 0.8]);
    expect([1, 2, 3, 4, 5].map((k) => round(meanHat(FAST, k)))).toEqual([0.4, 0.26, 0.22, 0.2, 0.2]);
    expect([2, 3].map((k) => round(naive(0.4, k)))).toEqual([0.64, 0.784]);
    expect(round(breakEven(0.4, meanAt(FAST, 3), STRONG_PASS1))).toBe(0.5);
    expect(round(withJudge(0.4, 0.64, 0.5))).toBe(0.52);
  });

  it('khớp với cách liệt kê mọi tập con', () => {
    for (let hits = 0; hits <= 5; hits += 1) for (let k = 1; k <= 5; k += 1) {
      const sets = Array.from({ length: 32 }, (_, mask) => [0, 1, 2, 3, 4].filter((bit) => mask >> bit & 1)).filter((set) => set.length === k);
      expect(passAt(5, hits, k)).toBeCloseTo(sets.filter((set) => set.some((i) => i < hits)).length / sets.length, 10);
      expect(passHat(5, hits, k)).toBeCloseTo(sets.filter((set) => set.every((i) => i < hits)).length / sets.length, 10);
    }
  });
});
