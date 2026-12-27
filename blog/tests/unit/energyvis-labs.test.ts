import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BALLOON, BLOOM, CARDS, LB, PLACES, PUE, STATES, TOTAL, VIETNAM, energy, fit, force, lap, running, smoke, swap } from '../../../tools/du-an/energyvis-explainer/model';

const source = resolve(process.cwd(), '../tools/du-an/EnergyVis/frontend/src');
const json = (path: string) => JSON.parse(readFileSync(resolve(source, path), 'utf8'));
const lb = (name: string) => PLACES.find((p) => p[1] === name)![4];

describe('hoá đơn điện của một lần dạy máy', () => {
  it('dùng đúng số liệu từng bang và từng card đi kèm mã nguồn EnergyVis', () => {
    const data = json('NRELData.json') as Record<string, { co2_lb_kwh: number }>;
    expect(STATES).toHaveLength(Object.keys(data).length);
    for (const [, name, , , value] of STATES) expect(value, name).toBeCloseTo(data[name].co2_lb_kwh, 3);
    const eff = json('components/HardwareComponents/efficiency.json') as Record<string, number>;
    expect(CARDS.map((c) => c.eff)).toEqual(['geforce-gtx-1080-ti', 'geforce-rtx-2080-ti', 'tesla-v100-sxm2-16-gb', 'tesla-t4'].map((id) => eff[id]));
  });
  it('mỗi ô của bản đồ chỉ chứa một nơi', () => {
    expect(new Set(PLACES.map((p) => `${p[2]},${p[3]}`)).size).toBe(PLACES.length);
  });
  it('máy ăn ít oát mà chạy lâu thì tốn gấp đôi', () => {
    expect(energy(400, 2)).toBeCloseTo(0.8); expect(energy(200, 8)).toBeCloseTo(1.6); expect(energy(200, 4)).toBeCloseTo(energy(400, 2));
  });
  it('cùng một ký điện, chỗ cắm khác nhau thì khói khác nhau', () => {
    const grams = (name: string) => Math.round(smoke(1, PUE, lb(name)) * 1000), balls = (name: string) => Math.round(smoke(1, PUE, lb(name)) / BALLOON);
    expect(['Washington', 'Georgia', 'Kentucky', 'Việt Nam'].map(grams)).toEqual([61, 468, 1325, 1083]);
    expect(['Washington', 'Georgia', 'Kentucky', 'Việt Nam'].map(balls)).toEqual([3, 23, 66, 54]);
    expect(VIETNAM[4] * LB).toBeCloseTo(0.681);
  });
  it('một quả bóng cỡ 28 cm chứa chừng 20 gam khí', () => {
    const litres = BALLOON * 1000 / 44.01 * 24.47, wide = Math.cbrt(6 * litres / Math.PI) * 10;
    expect(litres).toBeCloseTo(11.1, 1); expect(wide).toBeGreaterThan(27); expect(wide).toBeLessThan(28.5);
  });
  it('kéo thước đoán trúng khi học đều, trượt khi giữa chừng đổi bài', () => {
    const guess = (grow: boolean) => { const sum = running(lap(grow)); return [fit(sum.slice(0, 4)).at(15), sum[15]]; };
    const [a, b] = guess(false), [c, d] = guess(true);
    expect(a).toBeCloseTo(1.64, 1); expect(b).toBeCloseTo(1.66); expect(c).toBeCloseTo(a); expect(d).toBeCloseTo(2.47);
  });
  it('thêm card cùng loại thì điện không đổi, đổi loại khéo hơn thì điện giảm', () => {
    expect(swap([8, 0, 0, 0]).all).toBeCloseTo(0.1); expect(swap([0, 4, 0, 0]).r).toBeCloseTo(0.843, 3); expect(swap([0, 0, 0, 4]).all).toBeCloseTo(0.0695, 3);
    expect(force([4, 0, 0, 0]) / force([0, 0, 0, 4])).toBeCloseTo(1.39, 2);
  });
  it('điện lúc tính toán chỉ là gần một nửa khí thải của BLOOM', () => { expect(TOTAL).toBeCloseTo(50.49); expect(BLOOM.running / TOTAL).toBeCloseTo(0.489, 2); });
});
