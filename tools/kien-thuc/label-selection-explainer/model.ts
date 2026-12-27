/** Tám tấm ảnh trong kho, ba máy cùng đoán, và mấy cách chọn ba tấm để tô. Mọi số ở đây là ví dụ tự đặt, trừ REAL. */
export interface Tile { name: string; at: readonly [slope: number, houses: number]; ask: readonly [number, number, number]; cloud?: boolean; picture: string }
export const RADIUS = 3, BUDGET = 3;
/** Tấm ruộng đã tô từ năm ngoái: nhờ nó mới có máy để mà hỏi. */
export const SEED = [0, 0] as const;
// . đất trống  : ruộng  = bờ đê, đường  # nhà  ^ sườn núi  A đỉnh núi  ~ nước  o mây mỏng  O mây dày
export const TILES: Tile[] = [
  { name: 'Ruộng', at: [1, 0], ask: [10, 10, 10], picture: '::::=:::::|::::=:::::|::::=:::::|==========|::::=:::::|::::=::~~:|::::=::~~:|==========|::::=:::::|::::=:::::' },
  { name: 'Bờ đê 1', at: [1, 1], ask: [40, 50, 60], picture: '~~~~~~~=::|~~~~~~=:::|~~~~~=::::|~~~~=:::::|~~~=::::::|~~=:::::::|~~=::::=::|~~=::::=::|~~~=:::=::|~~~~=::=::' },
  { name: 'Bờ đê 2', at: [1, 2], ask: [50, 60, 40], picture: '~~~~~~=:::|~~~~~=::::|~~~~=:::::|~~~~=:::::|~~~=::::=:|~~=:::::=:|~~=:::::=:|~~=::::=::|~~~=:::=::|~~~~=:::::' },
  { name: 'Phố 1', at: [1, 8], ask: [90, 10, 20], picture: '##~##~##~#|##~##~##~#|~~~~~~~~~~|##~##~##.#|##~##~##.#|~~~~~~....|##.##.##.#|##.##.##.#|..........|##.##.##.#' },
  { name: 'Phố 2', at: [2, 10], ask: [80, 10, 30], picture: '#~###~##~#|#~###~##~#|~~~~~~~~~~|#~##~###~#|#~##~###.#|~~~~~~....|#.###.##.#|#.###.##.#|..........|#.##.###.#' },
  { name: 'Núi', at: [9, 1], ask: [90, 30, 60], picture: '^^A^^^~^^^|^AA^^~~^A^|^^^^~~^AA^|A^^~~^^^^^|A^~~^^^A^^|^^~~^^AA^^|^~~^^^^^^A|^~~^^A^^AA|~~^^AA^^^^|~~^^^^^^^^' },
  { name: 'Phố núi', at: [8, 7], ask: [70, 20, 30], picture: '^^##^~~^^A|^A##~~##^A|^^^~~^##^^|##~~^^^^##|##~~##^A##|^~~^##^A^^|~~^A^^##^^|~~^A##^##^|~^^^##^^^A|~~^^^^^^AA' },
  { name: 'Mây che', at: [5, 4], ask: [50, 50, 50], cloud: true, picture: 'ooOOoooooo|oOOOOooOOo|OOOOOOOOOO|oOOOOOOOOo|ooooOOoooo|ooOOoooOOo|oOOOOoOOOO|OOOOOOOOOO|oOOOooOOOo|oooooooooo' },
];
export const all = TILES.map((_, i) => i);

export const steps = (a: readonly number[], b: readonly number[]) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
const round = (x: number) => Math.round(x * 100 + 1e-9) / 100;
/** Entropy nhị phân, đơn vị bit; p là phần trăm. */
export const doubtOf = (percent: number) => { const p = percent / 100; return p <= 0 || p >= 1 ? 0 : -(p * Math.log2(p) + (1 - p) * Math.log2(1 - p)); };
export const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
export function judge(i: number) {
  const { ask } = TILES[i], average = mean(ask), group = doubtOf(average), each = ask.map(doubtOf), own = mean(each);
  return { average, group: round(group), each: each.map(round), own: round(own), fight: round(group - own) };
}
/** Số bước tới tấm đã tô gần nhất. Tấm mây tô rồi cũng không dạy được gì nên không tính. */
export function near(i: number, picked: readonly number[]) {
  let best = { steps: steps(TILES[i].at, SEED), from: -1 };
  for (const j of picked) if (!TILES[j].cloud) { const d = steps(TILES[i].at, TILES[j].at); if (d < best.steps) best = { steps: d, from: j }; }
  return best;
}
export const worth = (i: number, picked: readonly number[]) => round(judge(i).fight * near(i, picked).steps);
export const readable = (picked: readonly number[]) => all.filter((i) => !TILES[i].cloud && near(i, picked).steps <= RADIUS);
export type Rule = 'doubt' | 'fight' | 'far' | 'both';
const POINTS: Record<Rule, (i: number, picked: readonly number[]) => number> = { doubt: (i) => judge(i).group, fight: (i) => judge(i).fight, far: (i, p) => near(i, p).steps, both: worth };
export function next(rule: Rule, picked: readonly number[]) {
  return all.filter((i) => !picked.includes(i)).reduce((a, b) => (POINTS[rule](b, picked) > POINTS[rule](a, picked) ? b : a));
}
export function fill(rule: Rule) { const picked: number[] = []; while (picked.length < BUDGET) picked.push(next(rule, picked)); return picked; }
/** Thử hết 56 cách bốc ba tấm trong tám để biết bốc thăm thì trung bình được mấy tấm. */
export const LUCK = (() => { let sum = 0, n = 0; for (const a of all) for (const b of all) for (const c of all) if (a < b && b < c) { sum += readable([a, b, c]).length; n++; } return sum / n; })();

/** Đo thật: Bảng 1 của arXiv 2612.00052 (chọn 2 hoặc 3 trận lũ, 3 lần chạy, 11 trận lần lượt để dành làm bài thi). */
export const REAL = [
  { name: 'mỗi châu lục một trận', iou: 0.487, chips: 116.5 },
  { name: 'xa nhau trên bản đồ', iou: 0.499, chips: 75.7 },
  { name: 'mỗi vùng khí hậu một trận', iou: 0.516, chips: 92.1 },
  { name: 'bốc thăm', iou: 0.52, chips: 80.6 },
  { name: 'trận nhiều ảnh nhất', iou: 0.534, chips: 134.3 },
  { name: 'lý lịch khác nhau nhất', iou: 0.536, chips: 73.3 },
] as const;
/** Cùng bài báo: học trên cả mười trận còn lại. */
export const CEILING = 0.564;
