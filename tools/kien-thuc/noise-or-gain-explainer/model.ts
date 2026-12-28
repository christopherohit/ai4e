// Chọn người giỏi nhất trong nhiều người giống hệt nhau thì được gì: tung xu, bài thi, thử nhiều lần, và so từng câu một.
import { rng } from '../../_shared/o-ly/kit';

export const PEOPLE = 50, TOSSES = 20, BASE = 0.75;
/** Mỗi người tung `n` lần, trả về số mặt ngửa. */
export const toss = (seed: number, people = PEOPLE, n = TOSSES, p = 0.5) => { const next = rng(seed); return Array.from({ length: people }, () => { let k = 0; for (let i = 0; i < n; i++) if (next() < p) k++; return k; }); };
export const best = (xs: readonly number[]) => xs.reduce((a, x, i) => (x > xs[a] ? i : a), 0);
export const choose = (n: number, k: number) => { let c = 1; for (let i = 1; i <= k; i++) c = c * (n - k + i) / i; return c; };
export const binom = (n: number, k: number, p = 0.5) => choose(n, k) * p ** k * (1 - p) ** (n - k);
export const atLeast = (n: number, k: number, p = 0.5) => { let s = 0; for (let i = k; i <= n; i++) s += binom(n, i, p); return s; };
/** Sai số chuẩn của điểm số khi đề có n câu. */
export const standardError = (n: number, p = BASE) => Math.sqrt(p * (1 - p) / n);
/** Xác suất có ít nhất một bản vô dụng lọt ngưỡng 5% khi thử m bản. */
export const fooled = (m: number, alpha = 0.05) => 1 - (1 - alpha) ** m;
/** Trung bình trên nhiều đợt: quán quân trong m bản giống hệt nhau trông hơn bao nhiêu điểm. */
export function curse(m: number, n: number, seasons = 600, seed = 11) {
  const next = rng(seed), normal = () => Math.sqrt(-2 * Math.log(next() + 1e-12)) * Math.cos(2 * Math.PI * next()), se = standardError(n);
  let dev = 0, fresh = 0;
  for (let s = 0; s < seasons; s++) { let top = -Infinity; for (let i = 0; i < m; i++) top = Math.max(top, normal()); dev += top; fresh += normal(); }
  return { dev: dev / seasons * se, fresh: fresh / seasons * se };
}
/** Kiểm định dấu hai phía trên những câu mà hai bản trả lời khác nhau. */
export const signTest = (won: number, lost: number) => { const n = won + lost; return n ? Math.min(1, 2 * atLeast(n, Math.max(won, lost))) : 1; };
/** Hiệu điểm và khoảng tin cậy 95% khi so từng câu một trên cùng đề. */
export function paired(won: number, lost: number, n = 200) { const d = (won - lost) / n, se = Math.sqrt((won + lost) / n - d * d) / Math.sqrt(n); return { d, se, low: d - 1.96 * se, high: d + 1.96 * se }; }

/** arXiv:2612.15967. Tỉ lệ nhận nhầm khi không có cải tiến thật; và độ dao động khi chạy lại y nguyên mã. */
export const PAPER = { once: 45.8, peek: 11.4, clock: 0.2, before: 0.12, after: 0.55, conditions: 16, runs: 480 } as const;
