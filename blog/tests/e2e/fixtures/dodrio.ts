import type { Page } from '@playwright/test';

/**
 * Dữ liệu giả cho Dodrio, đúng khuôn các tệp ở poloclub.github.io/dodrio/data (bản thật nặng 2,2 GB).
 * Câu mẫu cố ý dùng những từ trùng với nhãn giao diện mà bảng dịch có: not, real, model, out, next, close.
 */
export const DODRIO_WORDS = ['not', 'a', 'real', 'model', ';', 'the', 'next', 'close', 'fight', 'to', 'figure', 'it', 'out', '.'];
const ID = '1562';
const tokens = ['[CLS]', ...DODRIO_WORDS, '[SEP]'];
const heads = Array.from({ length: 12 }, (_, i) => i);
/** Dãy số cố định, để ảnh chụp và phép thử không đổi giữa các lần chạy. */
const wave = (seed: number) => Math.abs(Math.sin(seed * 12.9898) * 43758.5453) % 1;

const attention = heads.map((layer) => heads.map((head) => tokens.map((_, row) => {
  const raw = tokens.map((__, column) => wave(layer * 997 + head * 131 + row * 17 + column + 1) ** 4);
  const sum = raw.reduce((total, value) => total + value, 0);
  return raw.map((value) => value / sum);
})));
const ranking = heads.map((head) => [1 - head / 12, [head, (head * 5) % 12]]);
const at = (word: string) => DODRIO_WORDS.indexOf(word);
const link = (parent: number, child: number, relation: string) => ({ parent, child, relation });

const files: Record<string, unknown> = {
  'sst2-dependencies.json': { [ID]: { words: DODRIO_WORDS, list: [
    link(-1, at('model'), 'root'), link(at('model'), at('not'), 'advmod'), link(at('model'), at('a'), 'det'), link(at('model'), at('real'), 'amod'),
    link(at('fight'), at(';'), 'punct'), link(at('fight'), at('the'), 'det'), link(at('fight'), at('next'), 'amod'), link(at('fight'), at('close'), 'amod'),
    link(at('model'), at('fight'), 'conj'), link(at('figure'), at('to'), 'mark'), link(at('fight'), at('figure'), 'acl'), link(at('figure'), at('it'), 'obj'),
    link(at('figure'), at('out'), 'compound:prt'), link(at('model'), at('.'), 'punct'),
  ] } },
  'sst2-saliency-list-grad-l1.json': { [ID]: { tokens: tokens.map((token, index) => ({ token, saliency: 0.2 * wave(index + 3) })), meta: { true_label: 1, predicted_label: 1, softmax_scores: [0.1, 0.9] } } },
  'sst2-sorted-syntactic-heads.json': { amod: { top_heads: [{ head: [3, 4], acc: 0.8 }] }, det: { top_heads: [{ head: [5, 6], acc: 0.9 }] }, 'compound:prt': { top_heads: [{ head: [5, 6], acc: 0.98 }] } },
  'sst2-sorted-saliency-heads.json': { [ID]: ranking },
  'sst2-sorted-confidence-heads.json': { [ID]: ranking },
  'sst2-atlas.json': heads.flatMap((layer) => heads.map((head) => ({ layer, head, semantic: wave(layer * 12 + head + 1), syntactic: wave(layer * 12 + head + 200), confidence: wave(layer * 12 + head + 400) }))),
  'table-list-sst2.json': [{ id: 1562, sentence: DODRIO_WORDS.join(' '), true_label: 1, predicted_label: 1, logit_distance: 0.12 }, { id: 7, sentence: 'close', true_label: 0, predicted_label: 1, logit_distance: 1.4 }],
  'embedding-list-sst2.json': [{ id: 1562, coords: [0.1, 0.4], label: 1, sentence: DODRIO_WORDS.join(' ') }, { id: 7, coords: [0.9, 0.8], label: 0, sentence: 'close' }],
};

/** Trả dữ liệu giả cho mọi yêu cầu tới trang của Polo Club, để phép thử không phụ thuộc mạng. */
export async function serveDodrioData(page: Page) {
  await page.route('https://poloclub.github.io/dodrio/data/**', async (route) => {
    const name = new URL(route.request().url()).pathname.split('/').pop() ?? '';
    const body = name.startsWith('attention-') ? attention : files[name];
    if (body === undefined) return route.fulfill({ status: 404, body: '' });
    return route.fulfill({ json: body, headers: { 'access-control-allow-origin': '*' } });
  });
}
