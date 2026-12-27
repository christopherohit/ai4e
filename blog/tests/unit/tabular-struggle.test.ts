import { describe, expect, it } from 'vitest';
import { BOARD, BOOK, correct, cut, forge, grow, judge, leaves, obeys, sample } from '../../../tools/kien-thuc/tabular-struggle-explainer/model';

describe('bảng dữ liệu khó ở đâu', () => {
  it('sổ thật dòng nào cũng đúng luật', () => { expect(BOOK.every(obeys)).toBe(true); });
  it('xáo từng cột: cột giống hệt mà luật vỡ', () => { const j = judge(forge('cot', 2)); expect(j.column).toBe(1); expect(j.law).toBeLessThan(0.5); expect(j.detective).toBeGreaterThan(0.75); });
  it('tính lại tổng thì đúng luật; chép y nguyên thì không có dòng mới', () => { expect(judge(forge('luat', 2)).law).toBe(1); const c = judge(forge('chep', 2)); expect(c.fresh).toBe(0); expect(c.detective).toBe(0.5); });
  it('bàn cờ: nhát dọc hay ngang nào cũng không bớt lẫn, thêm cột tích thì một nhát là xong', () => {
    for (const at of [-0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75]) { expect(cut((p) => p.x, at).gain).toBeCloseTo(0, 12); expect(cut((p) => p.y, at).gain).toBeCloseTo(0, 12); }
    expect(cut((p) => p.x * p.y, 0).gain).toBeCloseTo(0.5, 12); expect(BOARD).toHaveLength(64);
  });
  it('cây cần hai tầng cho một góc, nhiều tầng cho đường chéo, và lạc khi có cột rác', () => {
    const test = (shape: 'goc' | 'cheo' | 'co', junk = 0) => sample(shape, 2000, junk, 99);
    expect(correct(grow(sample('goc', 300, 0, 1), 2), test('goc'))).toBeGreaterThan(0.95);
    expect(correct(grow(sample('cheo', 300, 0, 1), 2), test('cheo'))).toBeLessThan(0.9);
    expect(leaves(grow(sample('cheo', 300, 0, 1), 6))).toBeGreaterThan(8);
    expect(correct(grow(sample('co', 300, 20, 1), 3), test('co', 20))).toBeLessThan(0.75);
  });
});
