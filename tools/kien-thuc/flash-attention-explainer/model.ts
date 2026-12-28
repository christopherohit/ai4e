// FlashAttention: đọc hết nhưng đọc khéo. Các số ở PAPER chép từ ba bài báo; phần còn lại là ví dụ nhỏ tính đúng công thức.

export const PAPER = {
  /** FlashAttention (arXiv:2205.14135), Hình 2: GPT-2 medium trên A100, cả lượt đi lẫn lượt về. */
  first: { flops: [66.6, 75.2], hbm: [40.3, 4.4], ms: [41.7, 7.3] },
  /** FlashAttention-3 (arXiv:2407.08608), Bảng 2: FP16, dài 8.448 token, 16 head, 128 chiều. */
  ablation: [['Không tách người chạy kho', 570], ['Không gối việc (xào rổ sau lúc nêm rổ trước)', 582], ['Đủ cả hai mẹo', 661]] as readonly (readonly [string, number])[],
  /** Đỉnh nhân ma trận 16 bit của H100, và mức FlashAttention-2, FlashAttention-3 chạm tới (nghìn tỷ phép tính mỗi giây). */
  peak: 989, fa2Share: 0.35, fa3Best: 740,
  /** Bảng 3: sai số so với cách tính 64 bit, trên số ngẫu nhiên có pha vài số rất to. Đơn vị phần nghìn. */
  error: [['16 bit', 0.19], ['8 bit, cân ngay', 24], ['8 bit, chỉ chia nhóm', 24], ['8 bit, chỉ trộn', 9.3], ['8 bit, đủ cả hai', 9.1]] as readonly (readonly [string, number])[],
} as const;

export const LENGTHS = [1024, 2048, 4096, 8192, 16384] as const;
/** Bảng điểm N × N của một head, số 16 bit, tính bằng MB. */
export const tableMB = (n: number) => n * n * 2 / 2 ** 20;

/** Bốn điểm số chia vào hai rổ, và điều mỗi chữ mang theo. */
export const SCORES: readonly number[] = [0, 1, 3, 1];
export const VALUES: readonly number[] = [10, 20, 40, 20];
export const BASKET = 2;
export interface Notebook { basket: number; scores: number[]; values: number[]; parts: number[]; /** sổ viết thẳng */ share: number; total: number; /** sổ viết theo tỉ lệ so với số lớn nhất từng gặp */ top: number; shrink: number; scaledShare: number; scaledTotal: number; guess: number }
/** Softmax cơ số 2 đi từng rổ. Chia đúng một lần ở cuối là ra kết quả của cả bảng. */
export function online(scores: readonly number[], values: readonly number[] = VALUES): Notebook[] {
  let share = 0, total = 0, top = -Infinity, scaledShare = 0, scaledTotal = 0;
  return Array.from({ length: scores.length / BASKET }, (_, b) => {
    const s = scores.slice(b * BASKET, (b + 1) * BASKET), v = values.slice(b * BASKET, (b + 1) * BASKET), parts = s.map(x => 2 ** x), next = Math.max(top, ...s), shrink = top === -Infinity ? 1 : 2 ** (top - next);
    share += parts.reduce((a, x) => a + x, 0); total += parts.reduce((a, x, i) => a + x * v[i]!, 0);
    scaledShare = scaledShare * shrink + parts.reduce((a, x) => a + x / 2 ** next, 0); scaledTotal = scaledTotal * shrink + parts.reduce((a, x, i) => a + x / 2 ** next * v[i]!, 0); top = next;
    return { basket: b + 1, scores: s, values: v, parts, share, total, top, shrink, scaledShare, scaledTotal, guess: total / share };
  });
}
export function wholeTable(scores: readonly number[], values: readonly number[] = VALUES) {
  const parts = scores.map(x => 2 ** x), sum = parts.reduce((a, x) => a + x, 0);
  return parts.reduce((a, x, i) => a + x * values[i]!, 0) / sum;
}

/** Lịch làm bếp, đơn vị phút: lấy đồ 2, xào 4, nêm 4. Xào là nhân ma trận, nêm là softmax. */
export const FETCH = 2, COOK = 4, SEASON = 4, BASKETS = 10;
export type Crew = 'alone' | 'runner' | 'pair';
export interface Job { lane: 0 | 1 | 2; kind: 'fetch' | 'cook' | 'season'; from: number; to: number; basket: number }
export function kitchen(crew: Crew) {
  const jobs: Job[] = [];
  if (crew === 'alone') for (let b = 0, t = 0; b < BASKETS; b++, t += FETCH + COOK + SEASON) jobs.push({ lane: 1, kind: 'fetch', from: t, to: t + FETCH, basket: b + 1 }, { lane: 1, kind: 'cook', from: t + FETCH, to: t + FETCH + COOK, basket: b + 1 }, { lane: 1, kind: 'season', from: t + FETCH + COOK, to: t + FETCH + COOK + SEASON, basket: b + 1 });
  else for (let b = 0; b < BASKETS; b++) {
    const start = FETCH + b * (crew === 'pair' ? COOK : COOK + SEASON), lane = crew === 'pair' && b % 2 ? 2 : 1;
    jobs.push({ lane: 0, kind: 'fetch', from: b * FETCH, to: (b + 1) * FETCH, basket: b + 1 }, { lane, kind: 'cook', from: start, to: start + COOK, basket: b + 1 }, { lane, kind: 'season', from: start + COOK, to: start + COOK + SEASON, basket: b + 1 });
  }
  const total = Math.max(...jobs.map(j => j.to));
  return { jobs, total, busy: BASKETS * COOK / total };
}

/** Phép trộn Hadamard bốn số, chia 2 để giữ nguyên độ dài. */
export const mix = ([a = 0, b = 0, c = 0, d = 0]: readonly number[]) => [a + b + c + d, a - b + c - d, a + b - c - d, a - b - c + d].map(x => x / 2);
export const QUERY: readonly number[] = [14, 1, 1, 0], KEY: readonly number[] = [2, 2, 2, 0];
export const dot = (a: readonly number[], b: readonly number[]) => a.reduce((s, x, i) => s + x * b[i]!, 0);
export function weigh(x: readonly number[], marks: number) { const step = Math.max(...x.map(Math.abs)) / marks; return { step, read: x.map(v => Math.round(v / step) * step) }; }
