import { describe, expect, it } from 'vitest';
import { A, STOPS, X, assign, hops, match, merge } from '../../../tools/kien-thuc/token-merging-explainer/model';
import { matmul, transpose } from '../../../tools/_shared/o-ly/kit';

const names = (list: readonly (readonly [number, number])[]) => list.map(([a, b]) => STOPS[a].name + STOPS[b].name);
describe('gộp token trên đồ thị', () => {
  it('chỉ nhìn giống nhau thì gộp xuyên qua sông', () => { expect(names(match('giong', 4))).toEqual(['AH', 'BG', 'CD', 'EF']); expect(merge('giong', 4).crossing).toBe(2); expect(hops('giong', 4, 0, 7)).toBe(0); });
  it('phải có đường nối thì hai bờ vẫn tách nhau', () => { expect(names(match('duong', 4))).toEqual(['CD', 'EF', 'AB', 'GH']); expect(merge('duong', 4).crossing).toBe(0); expect(hops('duong', 4, 0, 7)).toBe(3); expect(hops('duong', 0, 0, 7)).toBe(5); });
  it('A′ = SᵀAS giữ nguyên tổng, khớp ví dụ tính tay', () => {
    const S = assign(0.8), small = matmul(matmul(transpose(S), A), S), sig = matmul(transpose(S), X), sum = (m: number[][]) => m.flat().reduce((a, b) => a + b, 0);
    expect(small[0][0]).toBeCloseTo(3.52, 9); expect(small[0][1]).toBeCloseTo(1.48, 9); expect(sum(small)).toBeCloseTo(sum(A), 9);
    expect(sig[0][0]).toBeCloseTo(2.4, 9); expect(sig[1][1]).toBeCloseTo(4.8, 9);
    expect(matmul(matmul(transpose(assign(1)), A), assign(1))).toEqual([[4, 1], [1, 4]]);
  });
});
