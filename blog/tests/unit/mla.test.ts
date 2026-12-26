import { describe, expect, it } from 'vitest';
import { absorb, gigabytes, stored, unpack, withPlace, work } from '../../../tools/kien-thuc/mla-explainer/model';

describe('hình MLA', () => {
  it('dịch cả kho hay dịch câu hỏi đều ra cùng một điểm, với cả hai bạn', () => {
    expect(unpack('an')).toEqual({ keys: [[2, 4], [3, 1], [4, 3]], scores: [10, 5, 10] });
    expect(absorb('an')).toEqual({ asked: [5, 5], scores: [10, 5, 10] });
    expect(absorb('binh').scores).toEqual(unpack('binh').scores);
  });

  it('số lưu trong kho đúng cấu hình DeepSeek-V3 mà bài viết nêu', () => {
    expect(stored).toEqual({ mha: 32768, gqa: 2048, mla: 576 });
    expect(gigabytes(stored.mha, 8, 131072)).toBeCloseTo(4191.9, 1);
    expect(gigabytes(stored.gqa, 8, 131072)).toBeCloseTo(262, 1);
    expect(gigabytes(stored.mla, 8, 131072)).toBeCloseTo(73.7, 1);
  });

  it('kho 1.000 trang: 6.000 phép nhân so với 2.004', () => {
    expect(work(1000)).toEqual({ unpack: 6000, absorb: 2004 });
  });

  it('tấm vé số trang phân xử hai trang bằng điểm nội dung', () => {
    const { content, place, weights } = withPlace('an');
    expect(content[0]).toBe(content[2]);
    expect(place[0]).toBeCloseTo(0, 6);
    expect(Math.round(weights[2]! * 100)).toBe(82);
  });
});
