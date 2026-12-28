// Số đo lấy từ hai nguồn, đã đối chiếu tận bảng:
//  - How to Train a Frontier LLM-based ASR Model, arXiv:2612.15931, mục 4 tới 6 và Bảng 8.
//  - TranscribePsy2, huggingface.co/blog/qvac/transcribepsy2 (bảng tốc độ trên một H100, bảng tệp GGUF).
// Ví dụ chữ “ba” (CTC) và bốn bản chép (GRPO) là số tự đặt để tính tay được.

export const FRAMES_PER_SECOND = 100;
/** Ba lớp tích chập bước 2 ở đầu encoder gom 2 × 2 × 2 = 8 khung thành một nhịp. */
export const STRIDE = 8;

export interface AsrStage { readonly name: string; readonly tech: string; readonly wer: number; readonly ear: string; readonly bridge: string; readonly pen: string }
/** WER trung bình trên chín bộ kiểm tra (Bảng 8), dòng dùng Qwen3-0.6B làm phần viết chữ. */
export const ASR_STAGES: readonly AsrStage[] = [
  { name: '1. Luyện tai', tech: 'CTC', wer: 9.76, ear: 'học', bridge: 'chưa có', pen: 'chưa có' },
  { name: '2. Nối tai với bút', tech: 'SFT', wer: 8.22, ear: 'chỉnh nhẹ', bridge: 'học', pen: 'học' },
  { name: '3. Chấm nhiều bản', tech: 'GRPO', wer: 7.78, ear: '', bridge: '', pen: 'học theo điểm' },
];

// ---- CTC ------------------------------------------------------------------------------------------------------------
export const SYMBOLS = ['b', 'a', '_'] as const;
/** Niềm tin của máy ở ba khoảnh khắc, theo thứ tự b, a, trống. `a2` là phần dành cho “a” ở khoảnh khắc thứ hai. */
export const ctcFrames = (a2 = 0.5): readonly (readonly number[])[] => [[0.8, 0, 0.2], [(1 - a2) * 0.2, a2, (1 - a2) * 0.8], [0, 0.5, 0.5]];
/** Gộp các chữ giống nhau đứng sát nhau, rồi bỏ ô trống. */
export const collapse = (path: string) => path.replace(/(.)\1+/gu, '$1').replaceAll('_', '');
export interface CtcPath { readonly path: string; readonly cells: readonly number[]; readonly factors: readonly number[]; readonly p: number }
export function ctcPaths(word: string, a2 = 0.5): CtcPath[] {
  const frames = ctcFrames(a2), out: CtcPath[] = [];
  for (let i = 0; i < 27; i++) {
    const cells = [Math.floor(i / 9), Math.floor(i / 3) % 3, i % 3], path = cells.map((c) => SYMBOLS[c]).join('');
    if (collapse(path) !== word) continue;
    const factors = cells.map((c, t) => frames[t]![c]!);
    out.push({ path, cells, factors, p: factors.reduce((a, b) => a * b, 1) });
  }
  return out;
}
export const ctcTotal = (word: string, a2 = 0.5) => ctcPaths(word, a2).reduce((sum, x) => sum + x.p, 0);

// ---- Chấm bản chép --------------------------------------------------------------------------------------------------
export interface Slot { readonly kind: 'ok' | 'sub' | 'del' | 'ins'; readonly word: string }
/** So hai câu theo từng tiếng, trả về từng ô: đúng, sai chữ, thiếu, thừa. */
export function align(reference: string, hypothesis: string): Slot[] {
  const r = reference.split(' '), h = hypothesis.split(' ');
  const d = Array.from({ length: r.length + 1 }, (_, i) => Array.from({ length: h.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= r.length; i++) for (let j = 1; j <= h.length; j++) d[i]![j] = Math.min(d[i - 1]![j - 1]! + (r[i - 1] === h[j - 1] ? 0 : 1), d[i - 1]![j]! + 1, d[i]![j - 1]! + 1);
  const out: Slot[] = [];
  for (let i = r.length, j = h.length; i || j;) {
    if (i && j && d[i]![j] === d[i - 1]![j - 1]! + (r[i - 1] === h[j - 1] ? 0 : 1)) { out.unshift({ kind: r[i - 1] === h[j - 1] ? 'ok' : 'sub', word: h[j - 1]! }); i--; j--; }
    else if (i && d[i]![j] === d[i - 1]![j]! + 1) { out.unshift({ kind: 'del', word: r[i - 1]! }); i--; }
    else { out.unshift({ kind: 'ins', word: h[j - 1]! }); j--; }
  }
  return out;
}
export const SPOKEN = 'mua hai con cá rô';
export const COPIES = ['mua hai con cá rô', 'mua hai con cá', 'mua hai con gà rô', 'mưa hai con cá rô phi'] as const;
export interface Scored { readonly text: string; readonly slots: Slot[]; readonly errors: number; readonly wer: number; readonly advantage: number }
/** Thưởng = −WER; lợi thế = (thưởng − trung bình nhóm) / độ lệch chuẩn. Cả nhóm bằng điểm thì lợi thế là 0. */
export function scoreGroup(copies: readonly string[], spoken = SPOKEN): { rows: Scored[]; mean: number; std: number } {
  const n = spoken.split(' ').length, slots = copies.map((c) => align(spoken, c)), errors = slots.map((s) => s.filter((x) => x.kind !== 'ok').length);
  const reward = errors.map((e) => -e / n), mean = reward.reduce((a, b) => a + b, 0) / reward.length;
  const std = Math.sqrt(reward.reduce((a, b) => a + (b - mean) ** 2, 0) / reward.length);
  return { mean, std, rows: copies.map((text, i) => ({ text, slots: slots[i]!, errors: errors[i]!, wer: errors[i]! / n, advantage: std > 1e-9 ? (reward[i]! - mean) / std : 0 })) };
}

// ---- TranscribePsy2 -------------------------------------------------------------------------------------------------
export interface GgufProfile { readonly name: string; readonly bits: number; /** MiB */ readonly sizeMb06B: number; /** MiB */ readonly sizeMb250M: number; /** Điểm WER tiếng Anh tăng thêm so với bản gốc. */ readonly worse06B: number; readonly worse250M: number }
/** Dòng đầu là phép tính 627 triệu và 254 triệu tham số × 4 byte; ba dòng sau là tệp được công bố. */
export const GGUF_PROFILES: readonly GgufProfile[] = [
  { name: '32 bit', bits: 32, sizeMb06B: 2392, sizeMb250M: 969, worse06B: 0, worse250M: 0 },
  { name: '8 bit', bits: 8, sizeMb06B: 715, sizeMb250M: 291, worse06B: 0.03, worse250M: 0.02 },
  { name: '5 bit', bits: 5, sizeMb06B: 492, sizeMb250M: 211, worse06B: 0.06, worse250M: 0.06 },
  { name: '4 bit', bits: 4, sizeMb06B: 411, sizeMb250M: 180, worse06B: 0.17, worse250M: 0.21 },
];
/** Tiếng Anh, một H100, beam 4: nhanh gấp bao nhiêu lần thời gian nghe thật, và WER. */
export const SPEEDS = [
  { model: 'Bản 254 triệu', runtime: 'fast-gpu-asr', rtfx: 17068, wer: 7.26 },
  { model: 'Bản 627 triệu', runtime: 'fast-gpu-asr', rtfx: 13750, wer: 5.48 },
  { model: 'Bản 254 triệu', runtime: 'NeMo', rtfx: 4817, wer: 7.26 },
  { model: 'Bản 627 triệu', runtime: 'NeMo', rtfx: 4216, wer: 5.46 },
] as const;

/** Số giây máy cần để chép `minutes` phút ghi âm khi chạy nhanh gấp `realtimeFactor` lần thời gian thật. */
export function transcribeSeconds(minutes: number, realtimeFactor: number): number {
  return Number(((minutes * 60) / Math.max(1, realtimeFactor)).toFixed(3));
}
