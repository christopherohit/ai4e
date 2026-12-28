// Cắt câu nói thành từng tiếng: ma trận tự giống nhau, độ đổi khác dọc đường chéo, rồi chấm nhát cắt bằng F1 và R-value.
export const FRAME = 0.04;
export const WORDS = [
  { word: 'Má', phones: 'mmaaa', loud: [0.35, 0.5, 0.95, 0.9, 0.6] },
  { word: 'tôi', phones: 'tooyy', loud: [0.15, 0.8, 0.9, 0.75, 0.5] },
  { word: 'đi', phones: 'diii', loud: [0.3, 0.8, 0.85, 0.6] },
  { word: 'chợ', phones: 'ccwwww', loud: [0.2, 0.3, 0.9, 0.95, 0.8, 0.4] },
  { word: 'mua', phones: 'muuaa', loud: [0.4, 0.7, 0.9, 0.85, 0.55] },
  { word: 'cá', phones: 'kaaaa', loud: [0.1, 0.75, 0.95, 0.8, 0.4] },
];
export const T = WORDS.reduce((a, w) => a + w.phones.length, 0);
export const START = WORDS.map((_, i) => WORDS.slice(0, i).reduce((a, w) => a + w.phones.length, 0));
/** Chỗ nối thật giữa hai tiếng, tính bằng số mẩu từ đầu câu. */
export const TRUTH = START.slice(1);
export const LOUD = WORDS.flatMap((w) => w.loud);
export const wordAt = (t: number) => START.findLastIndex((s) => s <= t);

const PHONES = [...new Set(WORDS.flatMap((w) => [...w.phones]))];
const raw = WORDS.flatMap((w, i) => [...w.phones].map((p) => [...WORDS.map((_, k) => (k === i ? 0.78 : 0)), ...PHONES.map((q) => (q === p ? 0.6 : 0))]));
/** Miệng chuyển dần từ tiếng này sang tiếng kia, nên mẩu nào cũng dính một ít của mẩu bên cạnh. */
const frames = raw.map((v, t) => v.map((x, d) => x + 0.16 * ((raw[t - 1]?.[d] ?? 0) + (raw[t + 1]?.[d] ?? 0))));
const size = frames.map((v) => Math.hypot(...v));
export const SIM = frames.map((a, i) => frames.map((b, j) => a.reduce((s, x, d) => s + x * b[d], 0) / size[i] / size[j]));

const REACH = 2;
const mean = (rows: number[], cols: number[]) => { let s = 0; for (const i of rows) for (const j of cols) s += SIM[i][j]; return s / rows.length / cols.length; };
/** Hai mẩu bên trái, hai mẩu bên phải của chỗ nối t: trong nhà giống nhau bao nhiêu, trừ hai nhà giống nhau bao nhiêu. */
export function change(t: number) {
  const left = Array.from({ length: REACH }, (_, k) => t - REACH + k).filter((i) => i >= 0), right = Array.from({ length: REACH }, (_, k) => t + k).filter((i) => i < T);
  const inside = (mean(left, left) + mean(right, right)) / 2, across = mean(left, right);
  return { inside, across, score: inside - across };
}
export const CHANGE = Array.from({ length: T + 1 }, (_, t) => (t < 1 || t > T - 1 ? 0 : change(t).score));
/** Cắt ở những chỗ đổi khác nhất: cao hơn hai bên và vượt vạch. */
export const cutAt = (line: number) => CHANGE.flatMap((v, t) => (t > 0 && t < T && v >= line && v >= CHANGE[t - 1] && v > CHANGE[t + 1] ? [t] : []));

/** So nhát cắt với chỗ nối thật; lệch không quá một mẩu (40 ms) vẫn tính là trúng. */
export function grade(cuts: number[], truth = TRUTH, slack = 1) {
  const left = new Set(truth), hit: number[] = [];
  for (const c of [...cuts].sort((a, b) => a - b)) { const near = [...left].filter((t) => Math.abs(t - c) <= slack).sort((a, b) => Math.abs(a - c) - Math.abs(b - c))[0]; if (near !== undefined) { left.delete(near); hit.push(c); } }
  return { hit, ...rate(hit.length, cuts.length, truth.length) };
}
export function rate(hit: number, made: number, need: number) {
  const p = made ? hit / made : 0, r = hit / need, over = made / need - 1;
  const r1 = Math.hypot(1 - r, over), r2 = (-over + r - 1) / Math.SQRT2;
  return { p, r, over, f1: p + r ? 2 * p * r / (p + r) : 0, rval: 1 - (Math.abs(r1) + Math.abs(r2)) / 2 };
}

/** Sáu thanh, giọng Hà Nội, vẽ phỏng: cao độ 1 (thấp) tới 5 (cao) theo thời gian. */
export const TONES = [
  { word: 'ma', gloss: 'con ma', pitch: [3.3, 3.3, 3.25, 3.2, 3.2] }, { word: 'má', gloss: 'mẹ', pitch: [3, 3.1, 3.5, 4.3, 5] }, { word: 'mà', gloss: 'nhưng mà', pitch: [2.4, 2.2, 1.9, 1.6, 1.4] },
  { word: 'mả', gloss: 'ngôi mộ', pitch: [3, 2.3, 1.5, 1.9, 2.7] }, { word: 'mã', gloss: 'con ngựa', pitch: [3, 2.7, 2.1, 3.9, 4.8] }, { word: 'mạ', gloss: 'cây lúa non', pitch: [2.8, 2.5, 2, 1.3] },
];
/** Bảng I và III của arXiv:2612.01115: đúng chỗ cắt (F1) và ba bài kiểm tra hiểu, phần trăm. */
export const PAPER = [
  { name: { beginner: 'tự mò', engineer: 'ZeroSyl' }, f1: 74, rval: 76, scores: [66.6, 58.9, 67.0] }, { name: { beginner: 'được dạy', engineer: 'Spool' }, f1: 93, rval: 94, scores: [64.8, 59.2, 67.1] }, { name: { beginner: 'theo đáp án', engineer: 'MFA' }, f1: 100, rval: 100, scores: [63.9, 61.5, 69.5] },
];
