// Bảng dữ liệu khó ở đâu: làm bảng giả mà giữ luật giữa các cột, và cây quyết định chỉ biết cắt thẳng góc.
import { rng } from '../../_shared/o-ly/kit';

// ---------- Sổ tiệm bánh: số cái, giá một cái, tổng tiền (nghìn đồng) ----------
export type Row = readonly [count: number, price: number, total: number];
export const BOOK: Row[] = ([[2, 5], [1, 20], [6, 5], [3, 10], [4, 10], [1, 15], [5, 2], [2, 20]] as const).map(([n, p]) => [n, p, n * p] as const);
export type Way = 'cot' | 'luat' | 'chep';
export const obeys = ([n, p, t]: Row) => n * p === t;
const shuffle = <T>(xs: readonly T[], next: () => number) => { const out = [...xs]; for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; } return out; };
/** cot: xáo riêng từng cột. luat: xáo hai cột đầu rồi tính lại tổng. chep: chép y nguyên, chỉ đổi thứ tự dòng. */
export function forge(way: Way, seed: number): Row[] {
  const next = rng(seed);
  if (way === 'chep') return shuffle(BOOK, next);
  const [n, p, t] = [0, 1, 2].map((c) => shuffle(BOOK.map((r) => r[c]), next));
  return n.map((x, i) => [x, p[i], way === 'luat' ? x * p[i] : t[i]] as const);
}
export const copied = (row: Row) => BOOK.some((r) => r.every((v, c) => v === row[c]));
/** Khoảng cách Kolmogorov-Smirnov: hai đường tích luỹ cách nhau xa nhất bao nhiêu. */
export const ks = (a: number[], b: number[]) => Math.max(...[...new Set([...a, ...b])].map((v) => Math.abs(a.filter((x) => x <= v).length / a.length - b.filter((x) => x <= v).length / b.length)));
export function judge(rows: Row[]) {
  const alike = [0, 1, 2].map((c) => 1 - ks(BOOK.map((r) => r[c]), rows.map((r) => r[c]))), law = rows.filter(obeys).length / rows.length;
  // Thám tử chỉ thử luật nhân: AUC khi phân biệt dòng thật với dòng giả.
  return { alike, column: alike.reduce((a, b) => a + b, 0) / 3, law, fresh: rows.filter((r) => !copied(r)).length / rows.length, detective: 1 - law / 2 };
}

// ---------- Bàn cờ và con dao ----------
export type Shape = 'goc' | 'cheo' | 'co';
export const label: Record<Shape, (x: number, y: number) => number> = { goc: (x, y) => +(x > 0 && y > 0), cheo: (x, y) => +(y > x), co: (x, y) => +(x * y < 0) };
const mix = (ys: number[]) => { const p = ys.length ? ys.reduce((a, b) => a + b, 0) / ys.length : 0; return 1 - p * p - (1 - p) * (1 - p); };
export const gini = mix;
/** 64 chấm đặt đều trên bàn cờ 8 × 8. */
export const BOARD = Array.from({ length: 64 }, (_, i) => { const x = (i % 8 - 3.5) / 4, y = (Math.floor(i / 8) - 3.5) / 4; return { x, y, z: label.co(x, y) }; });
/** Một nhát cắt làm bớt lẫn được bao nhiêu. */
export function cut(value: (p: (typeof BOARD)[number]) => number, at: number) {
  const left = BOARD.filter((p) => value(p) <= at).map((p) => p.z), right = BOARD.filter((p) => value(p) > at).map((p) => p.z), all = mix(BOARD.map((p) => p.z));
  return { left: mix(left), right: mix(right), sizes: [left.length, right.length], gain: all - (left.length * mix(left) + right.length * mix(right)) / 64 };
}

// ---------- Cây quyết định tham lam ----------
export type Tree = { value: number } | { col: number; at: number; left: Tree; right: Tree };
export interface Sample { X: number[][]; y: number[] }
export function sample(shape: Shape, n: number, junk: number, seed: number): Sample { const next = rng(seed); const X = Array.from({ length: n }, () => Array.from({ length: 2 + junk }, () => next() * 2 - 1)); return { X, y: X.map((r) => label[shape](r[0], r[1])) }; }
export function grow({ X, y }: Sample, depth: number, ids = X.map((_, i) => i)): Tree {
  const ones = ids.reduce((a, i) => a + y[i], 0), n = ids.length;
  if (!depth || !ones || ones === n || n < 4) return { value: ones * 2 >= n ? 1 : 0 };
  let best = { gain: 1e-9, col: -1, at: 0 };
  const now = 2 * (ones / n) * (1 - ones / n) * n;
  for (let col = 0; col < X[0].length; col++) {
    const order = [...ids].sort((a, b) => X[a][col] - X[b][col]);
    let seen = 0;
    for (let k = 1; k < n; k++) {
      seen += y[order[k - 1]];
      if (k < 2 || n - k < 2) continue;
      const p = seen / k, q = (ones - seen) / (n - k), gain = now - 2 * p * (1 - p) * k - 2 * q * (1 - q) * (n - k);
      if (gain > best.gain) best = { gain, col, at: (X[order[k - 1]][col] + X[order[k]][col]) / 2 };
    }
  }
  if (best.col < 0) return { value: ones * 2 >= n ? 1 : 0 };
  return { col: best.col, at: best.at, left: grow({ X, y }, depth - 1, ids.filter((i) => X[i][best.col] <= best.at)), right: grow({ X, y }, depth - 1, ids.filter((i) => X[i][best.col] > best.at)) };
}
export const ask = (tree: Tree, row: readonly number[]): number => ('value' in tree ? tree.value : ask(row[tree.col] <= tree.at ? tree.left : tree.right, row));
export const leaves = (tree: Tree): number => ('value' in tree ? 1 : leaves(tree.left) + leaves(tree.right));
export const junkCuts = (tree: Tree): number => ('value' in tree ? 0 : +(tree.col > 1) + junkCuts(tree.left) + junkCuts(tree.right));
export const correct = (tree: Tree, { X, y }: Sample) => X.filter((r, i) => ask(tree, r) === y[i]).length / X.length;

/** Trung bình trên nhiều bộ bài tập khác nhau, để không bị một bộ may mắn đánh lừa. */
export const usual = (shape: Shape, depth: number, junk: number, bags = 12) => Array.from({ length: bags }, (_, b) => correct(grow(sample(shape, 300, junk, 101 + b), depth), sample(shape, 400, junk, 999))).reduce((a, b) => a + b, 0) / bags;

/** arXiv:2612.00511, Bảng 7: phần dòng vi phạm luật. NaN là mô hình không nhận được cột chữ. */
export const PAPER = {
  sets: [{ beginner: 'phép<br>cộng', engineer: 'Bayesian' }, { beginner: 'hạt<br>vật lý', engineer: 'CERN' }, { beginner: 'sàn<br>tiền số', engineer: 'LOB' }, { beginner: 'đơn<br>hàng', engineer: 'Olist' }, { beginner: 'nhật ký<br>mạng', engineer: 'Honeypot' }], rules: ['một cột bằng tổng hai cột', 'khối lượng tính từ công thức vật lý', 'giá bán cách dương, giá mua cách âm', 'ngày giao không trước ngày mua', 'đoạn JSON phải đọc được'],
  models: ['CTGANP', 'TabDiff', 'TabDLM', 'ICL', 'Tabby'],
  broken: [[0.06, 0.99, 0, 0, NaN], [0, 0.65, 0, 0.02, NaN], [0.57, 1, 0, 0.04, 0.01], [0.02, 0.01, 0.81, 0.02, 0], [0, 0.99, 0.99, 0, 0]],
} as const;
