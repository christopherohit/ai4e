import { describe, expect, it } from 'vitest';
import { translateCnnText } from '../../src/integrations/runtime/cnn-locale';

describe('CNN Vietnamese labels', () => {
  it('translates controls and preserves surrounding whitespace', () => {
    expect(translateCnnText('  Show detail\n')).toBe('  Hiện chi tiết\n');
    expect(translateCnnText('Unit')).toBe('Theo lớp');
    expect(translateCnnText('Output value: 0.123')).toBe('Giá trị đầu ra: 0.123');
    expect(translateCnnText('Weight: -0.02')).toBe('Trọng số: -0.02');
    expect(translateCnnText('\n    Input (')).toBe('\n    Đầu vào (');
  });
  it('đặt “kênh” trước tên màu dù bản gốc tách làm hai mẩu', () => {
    expect((translateCnnText('Red') + translateCnnText(' channel')).trim()).toBe('Kênh đỏ');
    expect(translateCnnText('Green')).toBe('Kênh lục');
  });
  it('ghép các mẩu chữ rời thành câu tiếng Việt đúng trật tự', () => {
    const cau = (...mau: string[]) => mau.map(translateCnnText).join('').replace(/\s+/g, ' ').trim();
    expect(cau('Normalize ', 'logits', ' into ', 'class probabilities')).toBe('Chuẩn hoá logits thành xác suất các lớp');
    expect(cau('Hover over ', 'to see ', 'its ', 'logit', ' value')).toBe('Chỉ vào để xem logit của nó');
    expect(cau('Before ', 'normalization')).toBe('Trước khi chuẩn hoá');
  });
  it('không để lọt chữ “undefined” hay thuộc tính sẵn có của đối tượng', () => {
    expect(translateCnnText('undefined')).toBe('');
    expect(translateCnnText('constructor')).toBe('constructor');
  });
  it('preserves technical layer IDs and numerical values', () => {
    for (const term of ['Convolution', 'Pooling', 'Kernel', 'Bias', 'Padding:', 'Stride:', 'conv', 'max_pool']) {
      expect(translateCnnText(term)).toBe(term);
    }
    expect(translateCnnText('conv_1_1')).toBe('conv_1_1');
    expect(translateCnnText('(62, 62, 10)')).toBe('(62, 62, 10)');
  });
});
