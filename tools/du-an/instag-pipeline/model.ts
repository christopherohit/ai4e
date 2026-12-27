// Số liệu và phép tính của hình "InsTaG từng bước". Phần 1, 2 và nửa trái phần 4 là ví dụ tự đặt, tính ngay trong trình
// duyệt. Phần 3 và nửa phải phần 4 đọc motion-map.json, rút từ mô hình InsTaG đã huấn luyện (xem bake_motion_map.py).
// Phần 5: số đo hai mô hình của trang (docs/development/radiance-labs.md) và Bảng 2, 5 của arXiv:2502.20387.
import map from './motion-map.json';

export interface Region { name: string; count: number; mean: number; error: number; r: number }
export const MAP = map as { frames: number[]; open: number; shut: number; regions: Region[]; points: number[]; lipGap: number[]; teethGap: number[]; au25: number[]; gapCorrelation: number };
export const PARTICLES = { face: 10546, mouth: 858 };

function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const gauss = (r: () => number) => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());

// ---- 1. một chấm ảnh, ba cục bông màu ----
export interface Puff { name: string; x: number; y: number; sx: number; sy: number; opacity: number; shade: number }
/** Xếp từ gần tới xa. Đứng ở chấm (0,5; 0,5) thì ba cục che đúng 0,6; 0,5; 0,5. */
export const PUFFS: Puff[] = [
  { name: 'môi', x: 0.5, y: 0.5759, sx: 0.2, sy: 0.1, opacity: 0.8, shade: 220 },
  { name: 'bóng dưới môi', x: 0.6551, y: 0.5, sx: 0.16, sy: 0.12, opacity: 0.8, shade: 100 },
  { name: 'răng', x: 0.3467, y: 0.4003, sx: 0.2, sy: 0.13, opacity: 0.9, shade: 250 },
];
/** Xếp lớp từ gần tới xa: αᵢ = oᵢ·exp(−½d²), wᵢ = Tᵢ·αᵢ, Tᵢ₊₁ = Tᵢ(1 − αᵢ). */
export function paint(px: number, py: number) {
  let left = 1, colour = 0;
  const rows = PUFFS.map((p) => {
    const alpha = p.opacity * Math.exp(-0.5 * (((px - p.x) / p.sx) ** 2 + ((py - p.y) / p.sy) ** 2)), weight = left * alpha;
    const row = { ...p, alpha, before: left, weight, part: weight * p.shade };
    left -= weight; colour += row.part;
    return row;
  });
  return { rows, left, colour };
}

// ---- 2. mượn sổ chung (mô phỏng): độ mở miệng, tính bằng milimét, theo âm đang nói ----
export const SOUNDS = [{ at: 0, name: 'm' }, { at: 0.25, name: 'u' }, { at: 0.5, name: 'ê' }, { at: 0.75, name: 'o' }, { at: 1, name: 'a' }];
const logistic = (z: number) => 1 / (1 + Math.exp(-z)), low = logistic(-4.5), high = logistic(4.5);
/** Cuốn sổ chung: m 0 mm, ê 5 mm, a 10 mm. */
export const BOOK = (a: number) => 10 * (logistic(9 * (a - 0.5)) - low) / (high - low);
const HABITS = [[0.8, 0.5], [1.15, -0.4], [0.95, 0.3], [1.2, -0.6], [0.9, 0.2]];
/** Năm người học trước: cùng dáng, khác độ to và thói quen riêng. Trung bình của họ đúng bằng cuốn sổ. */
export const PEOPLE = HABITS.map(([scale, habit]) => (a: number) => scale * BOOK(a) + habit * Math.sin(2 * Math.PI * a));
export const TRUE_SCALE = 1.2, NOISE = 0.4, HEARD = [0.15, 0.65] as const;
export const TARGET = (a: number) => TRUE_SCALE * BOOK(a);
/** n khung hình của người mới, làm tròn như ghi vào sổ tay. Đoạn ngắn chỉ chứa các âm trong khoảng HEARD. */
export function samples(n: number, seed = 11) { const r = rng(seed); return Array.from({ length: n }, () => { const a = HEARD[0] + (HEARD[1] - HEARD[0]) * r(); return [Math.round(a * 100) / 100, Math.round((TARGET(a) + NOISE * gauss(r)) * 10) / 10] as [number, number]; }); }

function solve(A: number[][], b: number[]) {
  const n = b.length, M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
  }
  return M.map((row, i) => row[n] / row[i]);
}
/** Không có sổ: đa thức bậc 5, bình phương tối thiểu có phạt nhẹ, chỉ biết các chấm đã thấy. */
export function fitScratch(pts: readonly [number, number][], degree = 5, ridge = 1e-4) {
  const d = degree + 1, A = Array.from({ length: d }, () => new Array(d).fill(0)), b = new Array(d).fill(0);
  for (const [a, y] of pts) { const p = Array.from({ length: d }, (_, k) => a ** k); for (let i = 0; i < d; i++) { b[i] += p[i] * y; for (let j = 0; j < d; j++) A[i][j] += p[i] * p[j]; } }
  for (let i = 0; i < d; i++) A[i][i] += ridge;
  const w = solve(A, b);
  return (a: number) => w.reduce((s, c, k) => s + c * a ** k, 0);
}
/** Có sổ: chỉ tìm một con số, người này nhân với bao nhiêu (kéo nhẹ về 1 khi có quá ít chấm). */
export function fitBook(pts: readonly [number, number][]) {
  const pull = (NOISE / 0.3) ** 2, num = pts.reduce((s, [a, y]) => s + y * BOOK(a), pull), den = pts.reduce((s, [a]) => s + BOOK(a) ** 2, pull), scale = num / den;
  return Object.assign((a: number) => scale * BOOK(a), { scale });
}
const GRID = Array.from({ length: 101 }, (_, i) => i / 100);
/** Lệch trung bình (RMS, mm) trên mọi âm, kể cả âm chưa nghe. */
export const missBy = (fn: (a: number) => number) => Math.sqrt(GRID.reduce((s, a) => s + (fn(a) - TARGET(a)) ** 2, 0) / GRID.length);
const median = (n: number, fit: (pts: [number, number][]) => (a: number) => number) => Array.from({ length: 101 }, (_, k) => missBy(fit(samples(n, 100 + k)))).sort((a, b) => a - b)[50];
export const COUNTS = [3, 5, 10, 20, 40, 80];
export const CURVE = COUNTS.map((n) => ({ n, scratch: median(n, fitScratch), book: median(n, fitBook) }));

// ---- 5. điểm số ----
export const SITE = [
  { name: 'SyncTalk', frames: 7272, psnr: 35.49, lpips: 0.0178, lmd: 2.73, test: 728 },
  { name: 'InsTaG', frames: 250, psnr: 33.63, lpips: 0.0266, lmd: 2.93, test: 727 },
];
/** Bảng 5, arXiv:2502.20387, 5 giây video: bỏ từng món rồi đo lại. */
export const PARTS = [
  { name: 'không học trước', psnr: 28.66, lmd: 3.734, sync: 2.019 },
  { name: 'học trước', psnr: 28.76, lmd: 3.239, sync: 4.816 },
  { name: '+ phạt cùng hướng', psnr: 28.59, lmd: 3.223, sync: 5.124 },
  { name: '+ căn chỉnh', psnr: 28.69, lmd: 3.274, sync: 5.233 },
  { name: '+ dây nối', psnr: 28.86, lmd: 3.167, sync: 5.318 },
];
export const REAL_SYNC = 8.897;
/** Bảng 2, arXiv:2502.20387: PSNR và Sync-C khi người mới có 5, 10, 20 giây. */
export const LONGER = { seconds: [5, 10, 20], instag: { psnr: [28.863, 29.421, 30.352], sync: [5.318, 5.636, 5.764] }, talking: { psnr: [28.321, 29.13, 29.536], sync: [3.556, 4.663, 4.776] } };
