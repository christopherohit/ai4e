import { describe, expect, it } from 'vitest';
import { atLeast, best, curse, fooled, paired, signTest, standardError, toss } from '../../../tools/kien-thuc/noise-or-gain-explainer/model';

describe('hơn thật hay gặp may', () => {
  it('khớp các xác suất tính tay trong bài', () => {
    expect(atLeast(20, 15)).toBeCloseTo(0.0207, 4); expect(1 - (1 - atLeast(20, 15)) ** 50).toBeCloseTo(0.6485, 4);
    expect(standardError(200)).toBeCloseTo(0.0306, 4); expect(fooled(20)).toBeCloseTo(0.6415, 4); expect(fooled(50)).toBeCloseTo(0.923, 3);
  });
  it('thắng 10 câu thua 3 câu vẫn chưa đủ chắc', () => { expect(signTest(10, 3)).toBeCloseTo(0.0923, 4); const p = paired(10, 3); expect(p.d).toBeCloseTo(0.035, 9); expect(p.low).toBeLessThan(0.002); expect(p.high).toBeCloseTo(0.07, 2); });
  it('quán quân trong 30 bản giống nhau trông hơn vài điểm, thi lại thì hết', () => { const c = curse(30, 200, 4000); expect(c.dev).toBeGreaterThan(0.058); expect(c.dev).toBeLessThan(0.067); expect(Math.abs(c.fresh)).toBeLessThan(0.003); });
  it('cùng hạt giống thì cùng kết quả', () => { expect(toss(3)).toEqual(toss(3)); expect(best([1, 5, 5, 2])).toBe(1); });
});
