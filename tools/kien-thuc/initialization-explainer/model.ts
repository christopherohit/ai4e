/** Mạng 2–2–1 với tanh, học XOR bằng gradient descent toàn tập. Dùng chung cho hình và cho kiểm thử. */
export const DATA: [number, number, number][] = [[-1, -1, 0], [-1, 1, 1], [1, -1, 1], [1, 1, 0]];
export interface Net { W: number[][]; U: number[]; c: number }
export const INITS: Record<'same' | 'zero' | 'random', () => Net> = {
  same: () => ({ W: [[0.5, 0.3, 0.1], [0.5, 0.3, 0.1]], U: [0.6, 0.6], c: 0 }),
  zero: () => ({ W: [[0, 0, 0], [0, 0, 0]], U: [0, 0], c: 0 }),
  random: () => ({ W: [[0.9, -0.6, 0.2], [-0.4, 0.8, 0.3]], U: [0.7, 0.5], c: -0.1 }),
};
export function pass(net: Net) {
  const gW = net.W.map((row) => row.map(() => 0)), gU = [0, 0];
  let gc = 0, loss = 0;
  for (const [x1, x2, y] of DATA) {
    const h = net.W.map(([a, b, d]) => Math.tanh(a * x1 + b * x2 + d));
    const e = net.U[0] * h[0] + net.U[1] * h[1] + net.c - y;
    loss += e * e / DATA.length;
    const g = 2 * e / DATA.length;
    gc += g;
    h.forEach((hk, k) => { gU[k] += g * hk; const back = g * net.U[k] * (1 - hk * hk); gW[k][0] += back * x1; gW[k][1] += back * x2; gW[k][2] += back; });
  }
  return { loss, gW, gU, gc };
}
export function train(net: Net, steps: number, lr = 0.2): { net: Net; losses: number[] } {
  const losses: number[] = [];
  let now = net;
  for (let i = 0; i < steps; i++) {
    const { loss, gW, gU, gc } = pass(now);
    losses.push(loss);
    now = { W: now.W.map((row, k) => row.map((w, j) => w - lr * gW[k][j])), U: now.U.map((u, k) => u - lr * gU[k]), c: now.c - lr * gc };
  }
  return { net: now, losses };
}
