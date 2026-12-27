// Phần đầu tệp là bộ nhớ 4×4 mà blog/tests/unit/sequence-labs.test.ts kiểm tra; hình dùng tấm bảng giá và các thí nghiệm ở nửa sau.
// Toy associative memory for the Gated DeltaNet lab. Keys live in 4 channels, values are one-hot over 4 answers, so
// Sᵀk reads as "how strongly the memory answers X for this key". Everything is computed here; nothing comes from Qwen.
import { addMatrix, l2normalize, norm, outer, readOut, scaleMatrix, subtract, zeros, type Matrix, type Vector } from '../../_shared/sequence-lab/math';

export const ANSWERS = ['Huế', 'Hà Nội', 'Đồng', 'Tiếng Việt'] as const;
export const CHANNELS = ['kênh 1', 'kênh 2', 'kênh 3', 'kênh 4'] as const;
export type Fact = 'capital' | 'currency' | 'language';
export const FACTS: Record<Fact, { label: string; key: Vector }> = {
  capital: { label: 'thủ đô?', key: l2normalize([1, 0.18, 0, 0.12]) },
  currency: { label: 'tiền tệ?', key: l2normalize([0.12, 1, 0.2, 0]) },
  language: { label: 'ngôn ngữ?', key: l2normalize([0, 0.15, 1, 0.22]) },
};
const answer = (index: number) => ANSWERS.map((_, position) => (position === index ? 1 : 0));

export interface Token { text: string; fact?: Fact; k: Vector; v: Vector }
// Huế was the capital from 1802 (Nguyễn dynasty); Hà Nội is today's capital. The repeat at t=7 shows a near-zero write.
export const TOKENS: Token[] = [
  { text: 'thủ đô (1802) → Huế', fact: 'capital', k: FACTS.capital.key, v: answer(0) },
  { text: 'tiền tệ → Đồng', fact: 'currency', k: FACTS.currency.key, v: answer(2) },
  { text: 'ngôn ngữ → Tiếng Việt', fact: 'language', k: FACTS.language.key, v: answer(3) },
  { text: 'câu đệm', k: l2normalize([0.35, 0.3, 0.3, 1]), v: [0.2, 0.2, 0.2, 0.2] },
  { text: 'thủ đô (nay) → Hà Nội', fact: 'capital', k: FACTS.capital.key, v: answer(1) },
  { text: 'câu đệm', k: l2normalize([0.2, 0.4, 0.1, 1]), v: [0.1, 0.3, 0.1, 0.2] },
  { text: 'tiền tệ → Đồng', fact: 'currency', k: FACTS.currency.key, v: answer(2) },
  { text: 'ngôn ngữ → Tiếng Việt', fact: 'language', k: FACTS.language.key, v: answer(3) },
];

export interface Step {
  token: Token;
  prev: Matrix;
  decayed: Matrix;
  prediction: Vector;
  error: Vector;
  write: Matrix;
  state: Matrix;
  linear: Matrix;
  /** Mean ‖Sᵀk − v_latest‖ over the facts seen so far. */
  gdnError: number;
  linearError: number;
}

/** Latest value written for each fact up to and including step t. */
export function targets(t: number) {
  const latest: Partial<Record<Fact, Vector>> = {};
  for (const token of TOKENS.slice(0, t + 1)) if (token.fact) latest[token.fact] = token.v;
  return latest;
}

export function retrievalError(state: Matrix, t: number) {
  const known = Object.entries(targets(t)) as [Fact, Vector][];
  return known.reduce((sum, [fact, value]) => sum + norm(subtract(readOut(state, FACTS[fact].key), value)), 0) / known.length;
}

/** Gated delta rule: S̃ = αS, e = v − S̃ᵀk, S = S̃ + β k eᵀ. Linear attention for comparison: S = S + k vᵀ. */
export function simulate(alpha: number, beta: number): Step[] {
  let state = zeros(CHANNELS.length, ANSWERS.length);
  let linear = zeros(CHANNELS.length, ANSWERS.length);
  return TOKENS.map((token, t) => {
    const prev = state;
    const decayed = scaleMatrix(prev, alpha);
    const prediction = readOut(decayed, token.k);
    const error = subtract(token.v, prediction);
    const write = outer(token.k, error.map(value => value * beta));
    state = addMatrix(decayed, write);
    linear = addMatrix(linear, outer(token.k, token.v));
    return { token, prev, decayed, prediction, error, write, state, linear, gdnError: retrievalError(state, t), linearError: retrievalError(linear, t) };
  });
}

export const read = (state: Matrix, fact: Fact) => readOut(state, FACTS[fact].key);

// ---- Tấm bảng giá: mỗi món một dòng, cùng quy tắc với bộ nhớ ở trên nhưng mỗi key là đúng một dòng ----
export const DISHES = ['Phở', 'Trà', 'Bánh mì'] as const;
/** Sáu câu báo giá nghe được lần lượt: [món, giá nghìn đồng]. */
export const NEWS: readonly (readonly [number, number])[] = [[0, 30], [1, 5], [2, 20], [0, 35], [1, 5], [2, 15]];
export interface BoardStep { dish: number; price: number; before: number; error: number; write: number; board: number[]; previous: number[]; sum: number[] }
/** keep = α (giữ lại mấy phần trước mỗi câu), fix = β (sửa mấy phần chỗ lệch). `sum` là tấm bảng chỉ biết cộng. */
export function priceBoard(keep: number, fix: number): BoardStep[] {
  let board = DISHES.map(() => 0), sum = DISHES.map(() => 0);
  return NEWS.map(([dish, price]) => {
    const previous = board, faded = board.map(x => x * keep), before = faded[dish]!, error = price - before, write = fix * error;
    board = faded.map((x, i) => (i === dish ? x + write : x));
    sum = sum.map((x, i) => (i === dish ? x + price : x));
    return { dish, price, before, error, write, board, previous, sum };
  });
}

// ---- Thí nghiệm sức chứa: ghi lần lượt các cặp (key, value) ngẫu nhiên độ dài 1 vào một ma trận D × D ----
export const D = 32;
export const RUNS = 12;
function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function unit(r: () => number) { const v = Array.from({ length: D }, () => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r())); const n = Math.hypot(...v); return v.map(x => x / n); }
const blank = () => Array.from({ length: D }, () => new Array<number>(D).fill(0));
const readOff = (S: number[][], k: number[]) => { const out = new Array<number>(D).fill(0); for (let i = 0; i < D; i++) for (let j = 0; j < D; j++) out[j]! += k[i]! * S[i]![j]!; return out; };
const add = (S: number[][], k: number[], e: number[]) => { for (let i = 0; i < D; i++) for (let j = 0; j < D; j++) S[i]![j]! += k[i]! * e[j]!; };
const miss = (S: number[][], k: number[], v: number[]) => Math.hypot(...readOff(S, k).map((x, j) => x - v[j]!));
export const average = (a: readonly number[]) => a.reduce((s, v) => s + v, 0) / a.length;

export type Rule = 'sum' | 'delta';
export const LOADS = [8, 16, 32, 64, 128] as const;
/** Sai số đọc lại của từng cặp, từ cặp ghi đầu tiên tới cặp ghi sau cùng, trung bình RUNS lần. Bằng 1 là như không biết gì. */
export function recall(rule: Rule, count: number): number[] {
  const out = new Array<number>(count).fill(0);
  for (let run = 1; run <= RUNS; run++) {
    const r = rng(run), keys = Array.from({ length: count }, () => unit(r)), values = Array.from({ length: count }, () => unit(r)), S = blank();
    keys.forEach((k, t) => add(S, k, rule === 'sum' ? values[t]! : (p => values[t]!.map((x, j) => x - p[j]!))(readOff(S, k))));
    keys.forEach((k, t) => { out[t]! += miss(S, k, values[t]!) / RUNS; });
  }
  return out;
}

// ---- Đổi chuyện: 40 cặp của chuyện cũ, rồi 12 cặp của chuyện mới, mỗi cặp nghe đúng một lần ----
export const OLD = 40, NEW = 12;
/** keep: một hệ số giữ cố định, hoặc 'switch' = giữ hết, riêng lúc đổi chuyện thì xoá sạch. */
export function changeStory(keep: number | 'switch') {
  const oldMiss = new Array<number>(OLD + NEW).fill(0), newMiss = new Array<number>(OLD + NEW).fill(NaN);
  for (let i = OLD; i < OLD + NEW; i++) newMiss[i] = 0;
  for (let run = 1; run <= RUNS; run++) {
    const r = rng(100 + run), pairs = Array.from({ length: OLD + NEW }, () => [unit(r), unit(r)] as const), S = blank();
    pairs.forEach(([k, v], t) => {
      const a = keep === 'switch' ? (t === OLD ? 0 : 1) : keep;
      if (a !== 1) for (const row of S) for (let j = 0; j < D; j++) row[j]! *= a;
      const p = readOff(S, k); add(S, k, v.map((x, j) => x - p[j]!));
      const scoreOf = (from: number, to: number) => average(pairs.slice(from, to).map(([key, value]) => miss(S, key, value)));
      oldMiss[t]! += scoreOf(0, Math.min(OLD, t + 1)) / RUNS;
      if (t >= OLD) newMiss[t]! += scoreOf(OLD, t + 1) / RUNS;
    });
  }
  return { oldMiss, newMiss };
}

// ---- Số đo trong bài báo ----
export const PAPER = {
  /** Gated Delta Networks, Bảng 4: điểm trung bình của sáu bài tìm lại chi tiết, mô hình 1,3B. */
  recall: [['Mamba2', 29.8, 'board'], ['DeltaNet', 26.2, 'board'], ['Gated DeltaNet', 30.6, 'board'], ['Attention', 37.0, 'paper'], ['GDN + attention cửa sổ', 39.0, 'mix'], ['Mamba2 + GDN + cửa sổ', 40.1, 'mix']] as readonly (readonly [string, number, 'board' | 'paper' | 'mix'])[],
  /** Báo cáo Qwen3.8-Flash-Next, Bảng 1: điểm trung bình chín bộ đề, cùng cỡ 25B-A3B. */
  qwen: [['Toàn attention', 49.87, 'paper'], ['3 lớp cửa sổ + 1 attention', 51.15, 'paper'], ['3 lớp GDN + 1 attention', 53.81, 'mix']] as readonly (readonly [string, number, 'paper' | 'mix'])[],
} as const;

// ---- Memory per sequence: the Qwen3.8-Flash-Next shapes are shared with its lab ----
export { CONFIG as QWEN, memory as qwenMemory, gdnStateBytes, kvBytesPerToken } from '../qwen3-8-flash-next-explainer/model';
