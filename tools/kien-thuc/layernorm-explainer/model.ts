// Ba phép chuẩn hoá trên cùng một bảng: hàng là một mẫu (một chữ, một bản thu), cột là một chiều (một nhạc cụ).
import { transpose } from '../../_shared/o-ly/kit';

export const BASE = [1, 3, 5, 7];
export type Kind = 'rms' | 'ln' | 'bn';
export const versions = (base: number[], hum: number, gain: number) => [base, base.map((v) => v + hum), base.map((v) => v * gain)];
const average = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** Trả về trung bình và cỡ của từng nhóm (nhóm là hàng với LayerNorm, RMSNorm; là cột với BatchNorm). */
export function normalize(X: number[][], kind: Kind) {
  const groups = kind === 'bn' ? transpose(X) : X;
  const mean = groups.map((g) => (kind === 'rms' ? 0 : average(g)));
  const size = groups.map((g, i) => Math.sqrt(average(g.map((v) => (v - mean[i]) ** 2))));
  const group = (i: number, j: number) => (kind === 'bn' ? j : i);
  const centred = X.map((row, i) => row.map((v, j) => v - mean[group(i, j)]));
  const out = centred.map((row, i) => row.map((v, j) => (size[group(i, j)] < 1e-9 ? 0 : v / size[group(i, j)])));
  return { mean, size, centred, out, group };
}
