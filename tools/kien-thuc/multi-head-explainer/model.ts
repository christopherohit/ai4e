import { matmul, softmax } from '../../_shared/o-ly/kit';
export const tokens = ['Mèo', 'ngủ', 'vì', 'nó', 'mệt'];
/** Head 1 tìm "ai đang được nói tới", head 2 nhìn chữ ngay trước. Điểm đã chia căn. */
export const S1 = [[0, 1, 0, 0, 0.5], [2, 0, 0, 0.5, 0], [1, 0, 0, 0.5, 0], [3, 0, 0, 0.5, 0], [2.5, 0, 0, 1, 0]];
export const S2 = [[2, 0, 0, 0, 0], [3, 0, 0, 0, 0], [0, 3, 0, 0, 0], [0, 0, 3, 0, 0], [0, 0, 0, 3, 0]];
export const V1 = [[4, 0], [0, 1], [0, 0], [1, 0], [0, 2]];
export const V2 = [[1, 0], [0, 2], [0, 4], [1, 0], [0, 1]];
/** Trộn bốn cột đã ghép thành ba cột đầu ra. */
export const WO = [[1, 0, 0.5], [0, 1, 0], [0.5, 0, 0], [0, 0, 1]];
export function heads(average: boolean) {
  const mix = average ? S1.map((row, i) => row.map((x, j) => (x + S2[i][j]) / 2)) : null;
  const w1 = (mix ?? S1).map((row) => softmax(row)), w2 = (mix ?? S2).map((row) => softmax(row));
  const o1 = matmul(w1, V1), o2 = matmul(w2, V2);
  const cat = o1.map((row, i) => [...row, ...o2[i]]);
  return { w1, w2, o1, o2, cat, out: matmul(cat, WO) };
}
