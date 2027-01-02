import { describe, expect, it } from 'vitest';
import { fromScratch, matched, net, rotating, sum } from '../../../tools/kien-thuc/prefix-cache-explainer/model';

const one = (value: number) => Math.round(value * 10) / 10;

describe('hình prefix cache', () => {
  it('cho đúng những con số bài viết nhắc tới', () => {
    expect(sum(fromScratch())).toBe(1090);
    expect([1, 2, 4].map((readers) => sum(rotating(readers)))).toEqual([118, 234, 460]);
    expect([0, 3, 60, 600].map((hold) => one(net(hold)))).toEqual([0, 75.4, 73.8, 29.6]);
  });
  it('prefix dừng ở trang đầu tiên khác nhau', () => {
    expect(matched([1, 1, 0, 1, 1])).toBe(2);
    expect(matched([0, 1, 1])).toBe(0);
    expect(matched([1, 1, 1])).toBe(3);
  });
});
