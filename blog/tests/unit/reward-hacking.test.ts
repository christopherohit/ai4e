import { describe, expect, it } from 'vitest';
import { hackPay, needCheck, reallyClean, scoreShown, shares } from '../../../tools/kien-thuc/reward-hacking-explainer/model';

const one = (value: number) => Math.round(value * 1000) / 10;

describe('hình reward hacking', () => {
  it('cho đúng những con số bài viết nhắc tới', () => {
    expect(shares(0).map(one)).toEqual([1, 2, 3.9, 7.5, 13.9, 24.4, 39.3, 56.4, 72.1, 83.8, 91.2]);
    expect(one(shares(0.25)[10]!)).toBe(36.8);
    expect(one(scoreShown(shares(0)[10]!, 0))).toBe(95.6);
    expect(one(reallyClean(shares(0)[10]!))).toBe(4.4);
    expect(hackPay(0.25, 3)).toBe(0);
  });
  it('ngưỡng kiểm tra là chỗ hành vi hack ngừng lớn lên', () => {
    for (const fine of [0, 1, 3, 5]) {
      const edge = needCheck(fine);
      expect(shares(edge - 0.01, fine)[1]!).toBeGreaterThan(0.01);
      expect(shares(edge + 0.01, fine)[1]!).toBeLessThan(0.01);
    }
  });
});
