import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { translateToolLabel } from '../../src/integrations/runtime/tool-locale';

it('translates tool controls without changing model data or whitespace', () => {
  expect(translateToolLabel('  Generate\n')).toBe('  Sinh token\n');
  expect(translateToolLabel('SELECT A DATASET')).toBe('Chọn bộ dữ liệu');
  expect(translateToolLabel('Data Distribution')).toBe('Data Distribution');
  expect(translateToolLabel('0.1234')).toBe('0.1234');
  expect(translateToolLabel('BERT')).toBe('BERT');
  expect(translateToolLabel('Data visualization empowers us to')).toBe('Data visualization empowers us to');
});

it('keeps technical labels in English, including case, punctuation and whitespace', () => {
  for (const term of ['Attention', 'Embedding', 'Query', 'Key', 'Value', 'Dropout', 'Generator', 'Discriminator', 'Learning Rate:', '  Confusion Matrix\n']) {
    expect(translateToolLabel(term)).toBe(term);
  }
});

it('gives EnergyVis its own wording, including split CO₂ labels and quantities', () => {
  const say = (text: string) => translateToolLabel(text, 'energyvis');
  expect(`${say('How Your CO')}₂${say(' Emissions are Calculated')}`).toBe('Khí CO₂ được tính ra sao');
  expect(say('Quantity: 4')).toBe('Số lượng: 4');
  expect(say('Alternative: 5')).toBe('Phương án mới: 5');
  expect(say('Yes, explore alternatives')).toBe('Thử xem');
  expect(translateToolLabel('Quantity: 4')).toBe('Quantity: 4');
});

it('chỉ dịch nhãn của Dodrio, giữ tên thuật ngữ', () => {
  expect(translateToolLabel('Dependencies predicted by attention heads with top', 'dodrio')).toBe('Các đầu đứng đầu về');
  expect(translateToolLabel('Show Comparison', 'dodrio')).toBe('Hiện so sánh');
  expect(translateToolLabel('syntactic correlations', 'dodrio')).toBe('syntactic correlations');
});

it('dịch nhãn có số thay đổi của VisCUIT và Diffusion Explainer, giữ nguyên con số', () => {
  expect(translateToolLabel('Subgroup #2', 'viscuit')).toBe('Nhóm #2');
  expect(translateToolLabel('Similar Subgroup #296', 'viscuit')).toBe('Nhóm tương tự #296');
  expect(translateToolLabel('- Well-performing (#296): ', 'viscuit')).toBe('- Hiệu suất tốt (#296): ');
  expect(translateToolLabel('Representation of timestep 37', 'diffusion-explainer')).toBe('Representation ở bước 37');
  expect(translateToolLabel('Subgroup #2')).toBe('Subgroup #2');
});

it('nhãn trong VisCUIT trùng với chữ mà câu hỏi cuối bài nhắc tới', () => {
  const article = readFileSync(resolve(import.meta.dirname, '../../src/content/posts/du-an/danh-gia-thien-lech/viscuit.mdx'), 'utf8');
  for (const label of ['Prediction', 'Ground Truth', 'Confusion Matrix', 'Activation Score Threshold']) {
    expect(article).toContain(`“${translateToolLabel(label, 'viscuit')}`);
  }
});
