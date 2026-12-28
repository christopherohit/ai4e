import { beforeAll, describe, expect, it, vi } from 'vitest';

// Các hình "ô ly" tự gắn vào trang khi nạp; ở đây chỉ kiểm tra phần tính toán của chúng.
beforeAll(() => { vi.stubGlobal('document', { querySelectorAll: () => [] }); });
const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);

describe('PagedAttention', () => {
  it('giữ trước chỉ phục vụ được bốn khách, chia trang phục vụ cả sáu', async () => {
    const { closet, lastStep, samples } = await import('../../../tools/kien-thuc/paged-attention-explainer/steps');
    const running = (policy: 'reserve' | 'paged', t: number) => closet(policy, t).state.filter((x) => x === 'run').length;
    expect(running('reserve', 3)).toBe(4);
    expect(running('paged', 3)).toBe(6);
    expect(lastStep('paged')).toBeLessThan(lastStep('reserve'));
    for (const policy of ['reserve', 'paged'] as const) for (let t = 0; t <= 40; t++) {
      const { cells, table, state, words } = closet(policy, t);
      table.forEach((list, who) => list.forEach((spot, page) => expect(cells[spot]).toMatchObject({ who, page })));
      expect(new Set(table.flat()).size).toBe(table.flat().length);
      state.forEach((x, g) => { if (x === 'run') expect(sum(table[g].map((c) => cells[c]!.used))).toBe(words[g]); });
    }
    expect(new Set(samples(true).flat()).size).toBe(14);
    expect(new Set(samples(false).flat()).size).toBe(20);
  });
});

describe('Mixture of Experts', () => {
  it('một chuyên gia bị dồn việc, cộng bias thì chia đều', async () => {
    const { scores, chosen } = await import('../../../tools/kien-thuc/moe-explainer/steps');
    const load = (nudge: boolean) => scores(nudge).reduce((count, row) => { chosen(row, 2).forEach((e) => count[e]++); return count; }, [0, 0, 0, 0]);
    expect(load(false)).toEqual([2, 2, 2, 6]);
    expect(load(true)).toEqual([3, 3, 3, 3]);
  });
});

describe('LoRA', () => {
  it('các cặp dải dựng lại đúng ma trận khi đủ hạng', async () => {
    const { pairs } = await import('../../../tools/kien-thuc/lora-explainer/steps');
    const H = '11000011|11000011|11000011|11111111|11111111|11000011|11000011|11000011'.split('|').map((row) => [...row].map(Number));
    const kept = (r: number) => { const list = pairs(H, r); let miss = 0; H.forEach((row, i) => row.forEach((x, j) => { miss += (x - sum(list.map((p) => p.column[i] * p.row[j]))) ** 2; })); return 1 - miss / sum(H.flat()); };
    expect(kept(1)).toBeCloseTo(0.86, 2);
    expect(kept(2)).toBeCloseTo(1, 6);
  });
});

describe('Speculative decoding', () => {
  it('số chữ mỗi vòng nằm giữa 1 và K + 1', async () => {
    const { keep, expected } = await import('../../../tools/kien-thuc/speculative-decoding-explainer/steps');
    expect(keep(0.3, 0.6)).toBe(0.5);
    expect(keep(0.9, 0.6)).toBe(1);
    expect(expected([0, 0, 0])).toBe(1);
    expect(expected([1, 1, 1])).toBe(4);
    expect(expected([0.5, 0.5])).toBeCloseTo(1.75);
  });
});

describe('Quantization', () => {
  it('thước đối xứng để số lớn nhất rơi đúng nấc cuối', async () => {
    const { ruler } = await import('../../../tools/kien-thuc/quantization-explainer/steps');
    expect(Math.round(0.55 / ruler([0.42, -0.31, 0.55], 4))).toBe(7);
    expect(ruler([0.1, -0.8], 8)).toBeCloseTo(0.8 / 127);
  });
});

describe('Lập lịch theo từng bước', () => {
  it('lấp ghế ngay thì xong sớm hơn và không ai ngồi trùng ghế', async () => {
    const { seating } = await import('../../../tools/kien-thuc/inference-engineering-explainer/steps');
    expect(seating(false).total).toBe(10);
    expect(seating(true).total).toBe(8);
    for (const fill of [false, true]) {
      const { plan } = seating(fill);
      for (const a of plan) for (const b of plan) if (a !== b && a.seat === b.seat) expect(a.start + a.length <= b.start || b.start + b.length <= a.start).toBe(true);
    }
  });
});
