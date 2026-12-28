import { describe, expect, it } from 'vitest';
import { PICTURES, SIZE, STEPS, belief, draw, guess, landed, mix, sandSheet } from '../../../tools/kien-thuc/diffusion-steps-explainer/model';

const noisy = (picture: number, n: number, seed: number) => { const sand = sandSheet(seed), m = mix(n); return PICTURES[picture].grid.map((v, i) => m.keep * v + m.sand * sand[i]); };

describe('diffusion trên tám bức tranh nhỏ', () => {
  it('mọi tranh đủ 100 chấm, cùng nhóm chỉ khác vài chấm chi tiết', () => {
    for (const p of PICTURES) expect(p.grid).toHaveLength(SIZE * SIZE);
    for (let k = 0; k < PICTURES.length; k += 2) {
      expect(PICTURES[k].group).toBe(PICTURES[k + 1].group);
      const gap = PICTURES[k].grid.filter((v, i) => v !== PICTURES[k + 1].grid[i]).length;
      expect(gap).toBeGreaterThanOrEqual(4); expect(gap).toBeLessThanOrEqual(5);
    }
  });
  it('trộn tranh với cát giữ tổng bình phương bằng 1, và bước 21 là 0,8 với 0,6 như trong bài', () => {
    for (let n = 0; n <= STEPS; n++) { const m = mix(n); expect(m.keep ** 2 + m.sand ** 2).toBeCloseTo(1, 12); }
    expect(mix(21).keep).toBeCloseTo(0.8, 2); expect(mix(21).sand).toBeCloseTo(0.6, 2);
  });
  it('ít cát thì đoán trúng, toàn cát thì đoán ra ảnh trung bình', () => {
    expect(belief(noisy(3, 15, 5), 15)[3]).toBeGreaterThan(0.99);
    const w = belief(noisy(0, 50, 7), 50);
    expect(w.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
    expect(Math.max(...w)).toBeLessThan(0.2);
  });
  it('gạt đủ 50 lần thì dừng đúng ở một trong tám bức', () => {
    for (const seed of [2, 9, 16, 23]) {
      const film = draw(seed), end = landed(film).grid;
      expect(film).toHaveLength(STEPS + 1);
      film[0].x.forEach((v, i) => expect(v).toBeCloseTo(end[i], 2));
    }
  });
  it('hình dáng được quyết trước chi tiết', () => {
    const film = draw(16), sure = (n: number) => { const w = film[n].guess.weights; return { shape: Math.max(...[0, 2, 4, 6].map((k) => w[k] + w[k + 1])), detail: Math.max(...w) }; };
    expect(sure(38).shape).toBeGreaterThan(0.9); expect(sure(38).detail).toBeLessThan(0.85);
    expect(sure(20).detail).toBeGreaterThan(0.99);
  });
  it('câu dặn: 0 thì bỏ qua, 1 thì nghe lời, 7 thì đẩy quá tay', () => {
    expect(landed(draw(16)).group).toBe('nhà');
    expect(landed(draw(16, 'mèo', 0)).group).toBe('nhà');
    expect(landed(draw(16, 'mèo', 1)).group).toBe('mèo');
    const pushed = guess(sandSheet(16), STEPS, 'mèo', 7);
    expect(Math.max(...pushed.weights)).toBeGreaterThan(1); expect(Math.min(...pushed.weights)).toBeLessThan(0);
    expect(pushed.weights.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10);
  });
});
