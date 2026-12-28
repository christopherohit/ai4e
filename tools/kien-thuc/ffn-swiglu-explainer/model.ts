// Một khối FFN tí hon: tờ ghi 2 số, tủ 3 ngăn. Mỗi hàng của ba bảng là một ngăn (tức một nơ-ron).
import { dot } from '../../_shared/o-ly/kit';

export const START = [1, -0.5];
export const GATE = [[1, 0], [0.5, 1], [-1, 2]];
export const UP = [[2, 1], [1, -2], [0, -2]];
export const DOWN = [[1, -0.5], [0.5, 1], [-1, 2]];

/** silu: SwiGLU. gelu: GEGLU. relu: ReGLU. old: FFN hai ma trận năm 2017, không có nhánh nội dung. */
export type Kind = 'silu' | 'gelu' | 'relu' | 'old';
export const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));
/** Phân phối chuẩn tích luỹ, xấp xỉ Abramowitz và Stegun 7.1.26 (sai số dưới 1e-6). */
export const phi = (z: number) => {
  const x = Math.abs(z) / Math.SQRT2, t = 1 / (1 + 0.3275911 * x);
  const erf = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return 0.5 * (1 + (z < 0 ? -erf : erf));
};
export const open = (z: number, kind: Kind) => (kind === 'silu' ? z * sigmoid(z) : kind === 'gelu' ? z * phi(z) : Math.max(0, z));

export function ffn(x: number[], kind: Kind, gate = GATE, up = UP, down = DOWN) {
  const g = gate.map((row) => dot(row, x)), a = g.map((z) => open(z, kind)), u = up.map((row) => dot(row, x));
  const h = a.map((v, i) => (kind === 'old' ? v : v * u[i]));
  return { g, a, u, h, y: [0, 1].map((c) => h.reduce((sum, v, i) => sum + v * down[i][c], 0)) };
}
