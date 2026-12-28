/** L(x, y) = ½(x² + 25y²): dốc theo y gấp 25 lần theo x. */
export type Kind = 'sgd' | 'momentum' | 'adamw';
export interface Step { p: [number, number]; g: [number, number]; m: [number, number]; v: [number, number]; mh: [number, number]; vh: [number, number]; d: [number, number] }
export const loss = ([x, y]: readonly [number, number]) => 0.5 * (x * x + 25 * y * y);
export const START: [number, number] = [-8, 2];
export const B1 = 0.9, B2 = 0.999, EPS = 1e-8;
export function run(kind: Kind, lr: number, decay: number, steps: number): Step[] {
  let p: [number, number] = [...START], m: [number, number] = [0, 0], v: [number, number] = [0, 0];
  const out: Step[] = [{ p, g: [0, 0], m, v, mh: [0, 0], vh: [0, 0], d: [0, 0] }];
  for (let t = 1; t <= steps; t++) {
    const g: [number, number] = [p[0], 25 * p[1]];
    let mh: [number, number] = [0, 0], vh: [number, number] = [0, 0], d: [number, number];
    if (kind === 'sgd') d = [-lr * g[0], -lr * g[1]];
    else if (kind === 'momentum') { m = [0.9 * m[0] + g[0], 0.9 * m[1] + g[1]]; d = [-lr * m[0], -lr * m[1]]; }
    else {
      m = [B1 * m[0] + (1 - B1) * g[0], B1 * m[1] + (1 - B1) * g[1]];
      v = [B2 * v[0] + (1 - B2) * g[0] ** 2, B2 * v[1] + (1 - B2) * g[1] ** 2];
      mh = [m[0] / (1 - B1 ** t), m[1] / (1 - B1 ** t)]; vh = [v[0] / (1 - B2 ** t), v[1] / (1 - B2 ** t)];
      d = [-lr * (mh[0] / (Math.sqrt(vh[0]) + EPS) + decay * p[0]), -lr * (mh[1] / (Math.sqrt(vh[1]) + EPS) + decay * p[1])];
    }
    p = [p[0] + d[0], p[1] + d[1]];
    out.push({ p, g, m, v, mh, vh, d });
  }
  return out;
}
