// Phần tính của hình “hô mấy tiếng thì cả lớp vào đúng chỗ”. Mọi con số ở đây hoặc tính thật, hoặc chép từ bảng của bài báo
// ghi ngay bên cạnh. Không có đường cong ước lượng nào.
import type { Point } from '../../_shared/glass-lab/gfx';

// ---- Phần 1: một bạn đi từ (0, 0) tới (4, 8). Ví dụ tự đặt. ------------------------------------------------------------
export type Road = 'cong' | 'thang';
export const GOAL: Point = [4, 8];
/** Đường đúng: sang phải đều, còn lên thì đều (thẳng) hoặc chậm trước nhanh sau (cong). */
export const roadAt = (road: Road, t: number): Point => [4 * t, road === 'cong' ? 8 * t * t : 8 * t];
/** Hướng đúng ở thời điểm t: mỗi giờ lên bao nhiêu ô. */
export const climb = (road: Road, t: number) => (road === 'cong' ? 16 * t : 8);
/** Hô `calls` tiếng cách đều nhau, giữa hai tiếng thì đi thẳng (bước Euler). Trả về mọi chỗ đã dừng. */
export function walk(road: Road, calls: number): Point[] {
  const out: Point[] = [[0, 0]];
  for (let k = 0; k < calls; k++) out.push([4 * (k + 1) / calls, out[k][1] + climb(road, k / calls) / calls]);
  return out;
}
export const missed = (road: Road, calls: number) => GOAL[1] - walk(road, calls)[calls][1];

// ---- Phần 2: cả lớp, bài toán một chiều có lời giải chính xác. ----------------------------------------------------------
// Đầu giờ đứng theo N(0, 1). Cuối giờ đứng thành hai hàng quanh +2 và −2, mỗi hàng lệch 0,3.
export type Way = 'thang' | 'lai' | 'cong';
export const ROW = 2;
export const SPREAD = 0.3;
const ROWS = [ROW, -ROW] as const;

/** x_t = a·(chỗ cuối) + b·(chỗ đầu); da, db là đạo hàm theo t. Đường cong là cách trộn cos, sin của diffusion. */
function mixing(way: 'thang' | 'cong', t: number) {
  if (way === 'thang') return { a: t, b: 1 - t, da: 1, db: -1 };
  const k = Math.PI / 2;
  return { a: Math.sin(k * t), b: Math.cos(k * t), da: k * Math.cos(k * t), db: -k * Math.sin(k * t) };
}
/** Hướng trung bình của mọi đường đi qua chỗ x lúc t: E[x₁ − x₀ | x_t = x] khi kẻ thẳng. Công thức đóng, không phải mạng. */
export function direction(way: 'thang' | 'cong', x: number, t: number): number {
  const { a, b, da, db } = mixing(way, t), v = a * a * SPREAD ** 2 + b * b;
  const score = ROWS.map(m => -((x - a * m) ** 2) / (2 * v)), top = Math.max(...score);
  const weight = score.map(s => Math.exp(s - top)), total = weight[0] + weight[1];
  return ROWS.reduce((sum, m, i) => sum + weight[i] / total * (da * m + (a * da * SPREAD ** 2 + b * db) / v * (x - a * m)), 0);
}

/** Φ và nghịch đảo của nó, đủ chính xác để vẽ. */
function phi(z: number) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const tail = Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI) * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return z >= 0 ? 1 - tail : tail;
}
function solve(f: (x: number) => number, lo: number, hi: number) {
  for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (f(mid) < 0) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}
const quantile = (p: number) => solve(x => phi(x) - p, -6, 6);
/** Người đứng ở z lúc đầu sẽ về đâu nếu đi thật kỹ: ánh xạ tăng dần từ N(0, 1) sang hai hàng. */
export const home = (z: number) => { const p = phi(z); return solve(x => 0.5 * phi((x - ROW) / SPREAD) + 0.5 * phi((x + ROW) / SPREAD) - p, -5, 5); };

const crowd = (n: number) => Array.from({ length: n }, (_, i) => quantile((i + 0.5) / n));
export const KIDS = crowd(12).map(start => ({ start, end: home(start) }));
/** Lúc dạy, chỗ đầu và chỗ cuối bốc bừa. Bi (số 3) phải lên hàng trên, Bo (số 8) phải xuống hàng dưới, nên hai đường cắt nhau. */
export const BI = 3, BO = 8;
const SHUFFLE = [7, 1, 10, 8, 2, 11, 0, 5, 3, 9, 4, 6];
export const pairs = (way: Way) => KIDS.map((kid, i) => ({ start: kid.start, end: KIDS[way === 'lai' ? i : SHUFFLE[i]].end }));
/** Đường nối một đôi, ở thời điểm t. */
export const between = (way: Way, pair: { start: number; end: number }, t: number) => { const { a, b } = mixing(way === 'cong' ? 'cong' : 'thang', t); return a * pair.end + b * pair.start; };

/** Đi từ `start`, hô `calls` tiếng. Nối lại rồi thì hướng của mỗi người không đổi suốt đường. */
export function follow(way: Way, start: number, calls: number): Point[] {
  const out: Point[] = [[0, start]], still = way === 'lai' ? home(start) - start : 0;
  for (let k = 0; k < calls; k++) { const [t, x] = out[k]; out.push([(k + 1) / calls, x + (way === 'lai' ? still : direction(way, x, t)) / calls]); }
  return out;
}
const memo = new Map<string, number>();
/** Trung bình 12 bạn đứng lệch chỗ đúng bao nhiêu. */
export function gap(way: Way, calls: number) {
  const key = `${way}${calls}`;
  if (!memo.has(key)) memo.set(key, KIDS.reduce((sum, kid) => sum + Math.abs(follow(way, kid.start, calls)[calls][1] - kid.end), 0) / KIDS.length);
  return memo.get(key)!;
}
/** Đường đi thật kỹ của 48 bạn khác, để thấy chỗ đông chỗ thưa. */
const shades = new Map<Way, Point[][]>();
export function shade(way: Way) {
  if (!shades.has(way)) shades.set(way, crowd(48).map(z => follow(way, z, way === 'lai' ? 1 : 160).filter((_, i) => way === 'lai' || i % 4 === 0)));
  return shades.get(way)!;
}

// ---- Phần 3: DiT. Bảng 4 của Peebles và Xie, arXiv:2212.09748: ImageNet 256 × 256, 400 nghìn bước học, không guidance. ----
export interface PatchRow { p: 2 | 4 | 8; name: string; side: number; tokens: number; gflops: number; fid: number }
export const LATENT = 32;
export const PATCHES: readonly PatchRow[] = ([[8, 7.39, 106.41], [4, 29.05, 43.01], [2, 118.64, 19.47]] as const)
  .map(([p, gflops, fid]) => ({ p, name: `DiT-XL/${p}`, side: LATENT / p, tokens: (LATENT / p) ** 2, gflops, fid }));

/** Một tầng với cái núm, trên hai con số. Số tự đặt; phép tính là phép tính của adaLN-Zero. */
export interface Gate { scale: Point; shift: Point; knob: Point; spoken: Point }
export const GATES: Record<'dau' | 'sau', Gate> = {
  dau: { scale: [0, 0], shift: [0, 0], knob: [0, 0], spoken: [-50, 80] },
  sau: { scale: [0.2, -0.2], shift: [1, 1], knob: [0.5, 0.5], spoken: [4, -2] },
};
export const INPUT: Point = [10, 20];
export function floor(when: 'dau' | 'sau') {
  const g = GATES[when], mean = (INPUT[0] + INPUT[1]) / 2, sd = Math.abs(INPUT[1] - INPUT[0]) / 2;
  const each = (f: (i: 0 | 1) => number): Point => [f(0), f(1)];
  const normal = each(i => (INPUT[i] - mean) / sd);
  const styled = each(i => (1 + g.scale[i]) * normal[i] + g.shift[i]);
  const passed = each(i => g.knob[i] * g.spoken[i]);
  return { ...g, normal, styled, passed, out: each(i => INPUT[i] + passed[i]) };
}

// ---- Phần 4: số đo trong bài báo. ----------------------------------------------------------------------------------------
/** Bảng 1(a) của Rectified Flow, arXiv:2209.03003, CIFAR-10, một bước Euler và bộ giải RK45. */
export const RECTIFIED = [
  { name: 'Cong kiểu cũ', paper: 'VP ODE', one: 451, many: 3.93, nfe: 140, distilled: 16.23 },
  { name: 'Kẻ thẳng', paper: '1-Rectified Flow', one: 378, many: 2.58, nfe: 127, distilled: 6.18 },
  { name: 'Nối lại một lần', paper: '2-Rectified Flow', one: 12.21, many: 3.36, nfe: 110, distilled: 4.85 },
  { name: 'Nối lại hai lần', paper: '3-Rectified Flow', one: 8.15, many: 3.96, nfe: 104, distilled: 5.21 },
] as const;
/** Bảng 6 của Stable Diffusion 3, arXiv:2403.03206: điểm CLIP tụt bao nhiêu phần trăm so với 50 bước. */
export const SD3_STEPS = [5, 10, 20] as const;
export const SD3_DROP = [
  { layers: 15, drop: [4.30, 0.86, 0.21] },
  { layers: 30, drop: [3.59, 0.70, 0.24] },
  { layers: 38, drop: [2.71, 0.14, 0.08] },
] as const;
/** Bảng 1 của cùng bài: hạng trung bình qua nhiều phép đo, 1 là tốt nhất. */
export const SD3_RANK = { rfLognorm: 1.54, eps: 2.88, rf: 5.67 } as const;

/** Mật độ logit-normal trên (0, 1): lúc dạy, bốc thời điểm nào nhiều hơn. */
export function logitNormal(t: number, m = 0, s = 1): number {
  if (t <= 0 || t >= 1) return 0;
  return Math.exp(-((Math.log(t / (1 - t)) - m) ** 2) / (2 * s * s)) / (s * Math.sqrt(2 * Math.PI) * t * (1 - t));
}
/** Phần bài tập rơi vào khoảng [from, to]. */
export const share = (from: number, to: number) => { const z = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : phi(Math.log(t / (1 - t)))); return z(to) - z(from); };
