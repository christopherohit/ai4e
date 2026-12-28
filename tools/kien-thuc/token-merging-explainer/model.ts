// Gộp token trên đồ thị: gộp theo giống nhau (ToMe) và gộp theo giống nhau mà phải có cạnh nối (WiCoM). Rồi A' = SᵀAS trên đồ thị bốn nút.
export interface Stop { name: string; cars: number; at: readonly [number, number] }
/** Bốn trạm bờ Tây, bốn trạm bờ Đông. Số xe mỗi giờ là đặc trưng của trạm. */
export const STOPS: Stop[] = [
  { name: 'A', cars: 500, at: [70, 70] }, { name: 'B', cars: 460, at: [60, 210] }, { name: 'C', cars: 120, at: [180, 140] }, { name: 'D', cars: 100, at: [285, 140] },
  { name: 'E', cars: 170, at: [435, 140] }, { name: 'F', cars: 150, at: [540, 140] }, { name: 'G', cars: 450, at: [660, 210] }, { name: 'H', cars: 500, at: [650, 70] },
];
export const ROADS: readonly (readonly [number, number])[] = [[0, 1], [0, 2], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [5, 7], [6, 7]];
export const BRIDGE = [3, 4] as const;
export type Rule = 'giong' | 'duong';
const joined = (a: number, b: number) => ROADS.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
export const gap = (a: number, b: number) => Math.abs(STOPS[a].cars - STOPS[b].cars);
/** Các cặp được phép gộp, giống nhất đứng trước. */
export const pairs = (rule: Rule) => STOPS.flatMap((_, a) => STOPS.map((_, b) => [a, b] as const).filter(([x, y]) => x < y && (rule === 'giong' || joined(x, y)))).sort((p, q) => gap(...p) - gap(...q) || p[0] - q[0]);
/** Chọn tham lam: mỗi trạm chỉ được gộp một lần. */
export function match(rule: Rule, times: number) {
  const used = new Set<number>(), out: (readonly [number, number])[] = [];
  for (const p of pairs(rule)) { if (out.length >= times) break; if (used.has(p[0]) || used.has(p[1])) continue; out.push(p); used.add(p[0]); used.add(p[1]); }
  return out;
}
/** Nhóm của từng trạm sau khi gộp, và các đường còn lại giữa các nhóm. */
export function merge(rule: Rule, times: number) {
  const joins = match(rule, times), group = STOPS.map((_, i) => joins.find(([a, b]) => a === i || b === i)?.[0] ?? i), ids = [...new Set(group)];
  const roads = [...new Set(ROADS.map(([a, b]) => [group[a], group[b]].sort((x, y) => x - y)).filter(([a, b]) => a !== b).map((r) => r.join('-')))].map((r) => r.split('-').map(Number) as [number, number]);
  const cars = Object.fromEntries(ids.map((id) => { const own = group.flatMap((g, i) => (g === id ? [STOPS[i].cars] : [])); return [id, own.reduce((a, b) => a + b, 0) / own.length]; })) as Record<number, number>;
  const crossing = joins.filter(([a, b]) => a < 4 && b >= 4).length;
  return { joins, group, ids, roads, cars, crossing };
}
/** Số chặng ngắn nhất giữa hai trạm gốc trên bản đồ đã gộp. */
export function hops(rule: Rule, times: number, from: number, to: number) {
  const { group, roads } = merge(rule, times), dist = new Map([[group[from], 0]]), queue = [group[from]];
  while (queue.length) { const u = queue.shift()!; for (const [a, b] of roads) { const v = a === u ? b : b === u ? a : -1; if (v >= 0 && !dist.has(v)) { dist.set(v, dist.get(u)! + 1); queue.push(v); } } }
  return dist.get(group[to]) ?? Infinity;
}

/** Đồ thị bốn nút: hai cặp nối chặt (2), một cây cầu mảnh (1). */
export const A = [[0, 2, 0, 0], [2, 0, 1, 0], [0, 1, 0, 2], [0, 0, 2, 0]];
export const X = [[1, 0], [2, 1], [-1, 2], [-2, 3]];
export const assign = (sure: number) => [[1, 0], [sure, 1 - sure], [1 - sure, sure], [0, 1]];

/** Bảng IV của arXiv:2612.00256: sai số định vị (mét) theo số token gộp ở mỗi khối. */
export const PAPER = { budgets: [12, 16, 20], full: 1.288, rows: [{ name: 'ToMe', error: [2.048, 2.538, 3.267] }, { name: 'PiToMe', error: [2, 2.4, 3.1] }, { name: 'WiCoM', error: [1.872, 2.147, 2.975] }] };
