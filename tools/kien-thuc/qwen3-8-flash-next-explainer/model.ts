// Số liệu kiến trúc Qwen3.8-Flash-Next lấy từ model card, config.json và báo cáo kỹ thuật. Điểm của bộ chia việc, các vector nhỏ
// và câu ví dụ là tự đặt, không phải đầu ra của mô hình.
import { dot, seeded, softmax } from '../../_shared/sequence-lab/math';

export const CONFIG = {
  layers: 48, hidden: 2560, branches: 4, grRank: 320, vocab: 248_320, nativeContext: 262_144,
  gdn: { qkHeads: 16, vHeads: 48, headDim: 128, conv: 4 },
  qsa: { indexerHeads: 4, indexerDim: 128, coreHeads: 24, kvHeads: 2, coreDim: 256, ropeDim: 64, budget: 2048, block: 4 },
  moe: { experts: 512, topK: 10, shared: 1, intermediate: 640 },
} as const;

export type Mixer = 'GDN' | 'QSA';
export const mixerOf = (layer: number): Mixer => (layer % 4 === 0 ? 'QSA' : 'GDN');

/** Parameters of one routed expert: gate, up and down projections (2560 ↔ 640). */
export const expertParams = 3 * CONFIG.hidden * CONFIG.moe.intermediate;

const BF16 = 2;
/** Core K/V cached per token in one QSA layer (GQA: 2 KV heads × 256). Indexer keys and conv state are ignored. */
export const kvBytesPerToken = 2 * CONFIG.qsa.kvHeads * CONFIG.qsa.coreDim * BF16;
/** Recurrent state of one GDN layer: one d_k × d_v matrix per value head, independent of sequence length. */
export const gdnStateBytes = CONFIG.gdn.vHeads * CONFIG.gdn.headDim * CONFIG.gdn.headDim * BF16;
const qsaLayers = CONFIG.layers / 4;
export const memory = (tokens: number) => ({
  hybrid: qsaLayers * kvBytesPerToken * tokens + (CONFIG.layers - qsaLayers) * gdnStateBytes,
  allAttention: CONFIG.layers * kvBytesPerToken * tokens,
  gdnPart: (CONFIG.layers - qsaLayers) * gdnStateBytes,
});
/** Tokens that core attention reads per query in a QSA layer: complete-block budget plus the < r tail. */
export const coreReads = (tokens: number) => Math.min(tokens, CONFIG.qsa.budget + ((tokens - 1) % CONFIG.qsa.block));

export const SAMPLE_TOKENS = ['chợ', 'def', '3,14', 'xin', 'tensor'] as const;
const hash = (text: string) => [...text].reduce((value, char) => Math.imul(value ^ char.charCodeAt(0), 16777619) >>> 0, 2166136261);

/** Toy router: deterministic logits per (token, layer); top-10 renormalised with softmax as in the MoE equation. */
export function route(token: string, layer: number) {
  const random = seeded(hash(token) ^ Math.imul(layer, 2654435761));
  const logits = Array.from({ length: CONFIG.moe.experts }, () => random() * 2 + (random() > 0.985 ? 3 : 0));
  const top = logits.map((logit, expert) => ({ logit, expert })).sort((a, b) => b.logit - a.logit).slice(0, CONFIG.moe.topK);
  const weights = softmax(top.map(item => item.logit));
  return top.map((item, index) => ({ expert: item.expert, weight: weights[index] }));
}

// ---------- Kính lúp QSA trên 10 chữ, mỗi nhãn hai con số ----------
export const KEYS = [[2, 0], [2, 0], [4, 0], [0, 0], [0, 4], [0, 4], [0, 2], [0, 2], [1, 1], [1, 0]];
export const pooled = (keys: number[][]) => [0, 1].map((b) => [0, 1].map((d) => keys.slice(b * 4, b * 4 + 4).reduce((a, k) => a + k[d], 0) / 4));
/** Điểm từng nhóm: tích vô hướng rồi bỏ phần âm. Nhóm cao nhất được mở, hai chữ cuối luôn được giữ. */
export function lens(keys: number[][], query: number[]) {
  const blocks = pooled(keys), scores = blocks.map((k) => Math.max(0, dot(k, query))), open = scores[1] > scores[0] ? 1 : 0;
  return { blocks, scores, open, kept: keys.map((_, i) => i >= 8 || Math.floor(i / 4) === open) };
}

// ---------- Bốn làn, mỗi làn hai con số ----------
export const LANES = [[4, 2], [2, 4], [5, 1], [5, 4]], DIALS = [[0.5, 0.5], [0.5, 0.5], [0.8, 0.2], [0.2, 0.2]], POUR = [1.4, 0.6, 1, 0.3];
/** Đọc: vặn núm từng số rồi lấy trung bình bốn làn. Xưởng ở đây chỉ đổi chỗ hai số. Ghi: đổ kết quả vào từng làn theo liều riêng. */
export function lanes(R: number[][], G: number[][], s: number[]) {
  const x = [0, 1].map((d) => R.reduce((a, lane, i) => a + G[i][d] * lane[d], 0) / 4), y = [x[1], x[0]];
  return { x, y, next: R.map((lane, i) => lane.map((v, d) => v + s[i] * y[d])) };
}

// ---------- Bảng cụm chữ ----------
/** Địa chỉ trong bảng 20 triệu hàng: băm cụm chữ ra một con số. */
export const address = (words: string[]) => hash(words.join(' ')) % 20_000_000;
