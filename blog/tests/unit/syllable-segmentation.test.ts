import { describe, expect, it } from 'vitest';
import { TRUTH, T, SIM, cutAt, grade, rate } from '../../../tools/kien-thuc/syllable-segmentation-explainer/model';

describe('cắt câu nói thành từng tiếng', () => {
  it('ma trận giống nhau đối xứng, đường chéo bằng 1', () => {
    for (let i = 0; i < T; i++) { expect(SIM[i][i]).toBeCloseTo(1, 9); for (let j = 0; j < T; j++) expect(SIM[i][j]).toBeCloseTo(SIM[j][i], 9); }
  });
  it('vạch vừa phải thì cắt đúng cả năm chỗ nối', () => { expect(cutAt(0.4)).toEqual(TRUTH); expect(grade(cutAt(0.4)).f1).toBe(1); });
  it('vạch thấp thì cắt vụn: R-value rơi nhanh hơn F1', () => {
    const g = grade(cutAt(0.1));
    expect(g.r).toBe(1); expect(g.over).toBeGreaterThan(0.5); expect(g.rval).toBeLessThan(g.f1);
  });
  it('khớp hai ví dụ tính tay trong bài', () => {
    const a = rate(32, 40, 40), b = rate(36, 60, 40);
    expect(a.f1).toBeCloseTo(0.8, 6); expect(a.rval).toBeCloseTo(0.829, 3);
    expect(b.f1).toBeCloseTo(0.72, 6); expect(b.over).toBeCloseTo(0.5, 6); expect(b.rval).toBeCloseTo(0.533, 3);
  });
});
