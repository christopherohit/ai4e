// Bốn tầng, mỗi tầng một số riêng w. Không đường tắt: x ← w·x. Có đường tắt: x ← x + w·x.
import { rng } from '../../_shared/o-ly/kit';

export const START = 10;
export const OWN = [0.1, 0.2, -0.1, 0.5];

export function run(x0: number, w: number[], shortcut: boolean) {
  const x = [x0], f = [0];
  for (const k of w) { const add = k * x.at(-1)!; f.push(add); x.push(shortcut ? x.at(-1)! + add : add); }
  const g = Array<number>(w.length + 1).fill(1);
  for (let l = w.length - 1; l >= 0; l--) g[l] = g[l + 1] * (shortcut ? 1 + w[l] : w[l]);
  return { x, f, g };
}

/** Khai triển tích (1 + w₁)…(1 + wₙ): nhóm theo số nhánh đi qua. */
export function paths(w: number[]) {
  const groups = w.concat(0).map(() => [] as number[]);
  for (let mask = 0; mask < 2 ** w.length; mask++) {
    let product = 1, used = 0;
    w.forEach((k, i) => { if (mask >> i & 1) { product *= k; used++; } });
    groups[used].push(product);
  }
  return groups.map((items) => ({ count: items.length, sum: items.reduce((a, b) => a + b, 0), items }));
}

/** Cộng thật các nhánh ngẫu nhiên cỡ 1 vào một dòng 256 chiều; trả về cỡ của dòng khi mỗi nhánh nhân với scale. */
export function growth(branches: number, dims = 256, seed = 7) {
  const random = rng(seed), normal = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  const start = Array.from({ length: dims }, normal), sum = Array<number>(dims).fill(0), cross = [0], square = [0];
  const own = start.reduce((a, v) => a + v * v, 0);
  for (let n = 0; n < branches; n++) { for (let i = 0; i < dims; i++) sum[i] += normal(); cross.push(start.reduce((a, v, i) => a + v * sum[i], 0)); square.push(sum.reduce((a, v) => a + v * v, 0)); }
  return (n: number, scale: number) => Math.sqrt((own + 2 * scale * cross[n] + scale * scale * square[n]) / own);
}
