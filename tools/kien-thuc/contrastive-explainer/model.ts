import { softmax } from '../../_shared/o-ly/kit';
/** Bốn cặp trên vòng tròn đơn vị, lưu bằng góc (radian). a = ảnh, b = chú thích. */
export interface Pairs { a: number[]; b: number[] }
export const START = (): Pairs => ({ a: [0.35, 1.9, 3.3, 4.9], b: [1.2, 0.5, 4.6, 3.9] });
export function forward({ a, b }: Pairs, tau: number) {
  const S = a.map((x) => b.map((y) => Math.cos(x - y)));
  const rows = S.map((row) => softmax(row, tau));
  const cols = b.map((_, j) => softmax(S.map((row) => row[j]), tau));
  const n = a.length;
  const image = rows.reduce((sum, row, i) => sum - Math.log(row[i]), 0) / n, text = cols.reduce((sum, col, j) => sum - Math.log(col[j]), 0) / n;
  return { S, rows, cols, loss: (image + text) / 2, right: rows.filter((row, i) => row.every((x, j) => j === i || row[i] > x)).length };
}
/** Gradient chính xác của loss CLIP theo từng góc. */
export function step(pairs: Pairs, tau: number, lr: number): Pairs {
  const { rows, cols } = forward(pairs, tau), n = pairs.a.length, ga = pairs.a.map(() => 0), gb = pairs.b.map(() => 0);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const dS = (rows[i][j] + cols[j][i] - (i === j ? 2 : 0)) / (2 * n * tau), sin = Math.sin(pairs.a[i] - pairs.b[j]);
    ga[i] += dS * -sin; gb[j] += dS * sin;
  }
  const clip = (g: number) => Math.max(-0.35, Math.min(0.35, lr * g));
  return { a: pairs.a.map((x, i) => x - clip(ga[i])), b: pairs.b.map((x, j) => x - clip(gb[j])) };
}
