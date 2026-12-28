// Chọn ô ảnh nào để giữ: giống câu hỏi, và bỏ đi thì mất bao nhiêu (RSPrune, arXiv:2612.06109, mục 3).
import { softmax } from '../../_shared/o-ly/kit';

export type Kind = 'thuyền' | 'bến' | 'nước' | 'rừng' | 'đường';
export interface Tile { name: string; kind: Kind; /** giống câu hỏi */ alike: number; /** phần chú ý mà ô thuyền dành cho ô này */ look: number; /** ô này nói gì: [có bến, có nước] */ says: [number, number] }
export const TILES: Tile[] = [
  { name: 'thuyền', kind: 'thuyền', alike: 0.9, look: 0.3, says: [1, 1] },
  { name: 'bến', kind: 'bến', alike: 0.3, look: 0.25, says: [4, 0] },
  ...[1, 2, 3].map((n): Tile => ({ name: `nước ${n}`, kind: 'nước', alike: 0.5, look: 0.12, says: [0, 2] })),
  ...[1, 2].map((n): Tile => ({ name: `rừng ${n}`, kind: 'rừng', alike: 0.1, look: 0.03, says: [0, 0] })),
  { name: 'đường', kind: 'đường', alike: 0.2, look: 0.03, says: [0, 0] },
];
/** Chỗ của từng ô trên ảnh 2 hàng × 4 cột. */
export const PLACE = [[1, 1], [1, 0], [0, 0], [0, 1], [0, 2], [1, 2], [1, 3], [0, 3]] as const;
export const BOAT = 0;

/** Ô thuyền hiểu gì khi chỉ còn những ô này: chia lại phần chú ý cho đủ 100%. */
export function understand(kept: readonly number[]): [number, number] {
  const mass = kept.reduce((a, i) => a + TILES[i].look, 0);
  return [0, 1].map((k) => kept.reduce((a, i) => a + TILES[i].look * TILES[i].says[k], 0) / mass) as [number, number];
}
export const ALL = TILES.map((_, i) => i);
/** Bỏ riêng một ô rồi đo điều thuyền hiểu lệch đi bao nhiêu: ‖(b − m·o) ÷ (1 − m)‖². Ô được câu hỏi gọi tên thì không cần đo. */
export function removal(i: number) {
  if (i === BOAT) return 0;
  const full = understand(ALL), less = understand(ALL.filter((j) => j !== i));
  return (full[0] - less[0]) ** 2 + (full[1] - less[1]) ** 2;
}
const share = softmax(TILES.map((t) => t.alike / 0.25));
/** Hai ô giống nhau và nằm sát nhau (cách không quá một ô) thì giữ một là đủ thay cho nhau. */
export const same = (i: number, j: number) => (TILES[i].kind === TILES[j].kind && Math.max(Math.abs(PLACE[i][0] - PLACE[j][0]), Math.abs(PLACE[i][1] - PLACE[j][1])) <= 1 ? 1 : 0);

export type Rule = 'giong' | 'bo' | 'ca';
/** Chọn dần từng ô. Trả về thứ tự và điểm lúc được chọn. */
export function pick(rule: Rule, budget: number) {
  const chosen: number[] = [], points = TILES.map(() => 0);
  /** Phần chưa ai lo mà ô i lo được: của chính nó và của các ô giống nó nằm cạnh. */
  const gain = (i: number) => ALL.reduce((a, j) => a + removal(j) * Math.max(0, same(i, j) - (chosen.some((c) => same(c, j)) ? 1 : 0)), 0);
  const point = (i: number) => (rule === 'giong' ? TILES[i].alike : rule === 'bo' ? removal(i) : share[i] + gain(i));
  while (chosen.length < budget) {
    const rest = ALL.filter((i) => !chosen.includes(i)), best = rest.reduce((a, i) => (point(i) > point(a) + 1e-9 ? i : a));
    points[best] = point(best); chosen.push(best);
  }
  for (const i of ALL) if (!chosen.includes(i)) points[i] = point(i);
  return { chosen, points, share };
}
/** Bảng 2 của bài báo: bỏ 80% ô, Qwen3-VL-8B, bộ MME-RealWorld-RS, thời gian một câu hỏi. */
export const PAPER = [
  { name: 'Xem đủ ảnh', right: 41.9, seconds: 3.2 }, { name: 'DivPrune', right: 48.5, seconds: 4.6 }, { name: 'VisionZip', right: 51.1, seconds: 2 }, { name: 'ZOO-Prune', right: 52.7, seconds: 4.8 }, { name: 'RSPrune', right: 56.2, seconds: 0.5 },
];
