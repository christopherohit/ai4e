// Câu gốc “The black cat”, câu dịch “Con mèo đen”. Số trên thẻ tự đặt, đủ nhỏ để tính tay.
import { dot, matmul, softmax } from '../../_shared/o-ly/kit';

export const TARGET = ['Con', 'mèo', 'đen'];
export const SOURCE = ['The', 'black', 'cat'];
export const PAD = '(trống)';
export const FEATURES = ['mở đầu', 'con vật'];
export const Q = [[2, 0], [0, 2], [-2, 1]];
export const K = [[2, 0], [0, 1], [1, 2]];
export const V = [[1, 0], [0, 0.5], [0.5, 2]];

/** open: xem hết. causal: che nhầm như self-attention. pad: có ô độn mà quên che. padmask: ô độn đã che. */
export type Mask = 'open' | 'causal' | 'pad' | 'padmask';
export const padded = (mask: Mask) => mask === 'pad' || mask === 'padmask';
export const hiddenCell = (mask: Mask, i: number, j: number) => (mask === 'causal' && j > i) || (mask === 'padmask' && j === SOURCE.length);

export function crossAttention(q: number[][], k: number[][], v: number[][], mask: Mask) {
  const keys = padded(mask) ? [...k, [0, 0]] : k, values = padded(mask) ? [...v, [0, 0]] : v;
  const score = q.map((row, i) => keys.map((key, j) => (hiddenCell(mask, i, j) ? -Infinity : dot(row, key))));
  const weight = score.map((row) => softmax(row, Math.SQRT2));
  return { keys, values, score, weight, out: matmul(weight, values) };
}
