// Diffusion trên tám bức tranh 10 × 10 chấm. Bộ khử nhiễu ở đây không phải mạng nơ-ron mà là lời giải tối ưu viết ra
// được bằng công thức: trung bình có trọng số của các tranh đã học, tranh nào hợp với đám cát đang thấy thì nặng hơn.
export const SIZE = 10;
export const STEPS = 50;

const CAT = `
.#......#.
.##....##.
.########.
##########
##..##..##
##..##..##
##########
####..####
.########.
..######..`;
const FISH = `
..........
...####..#
.#######.#
##.#######
##########
##########
.#######.#
...####..#
..........
..........`;
const HOUSE = `
....##....
...####...
..######..
.########.
##########
.########.
.#..##..#.
.#..##..#.
.########.
.########.`;
const FLOWER = `
...####...
..######..
.###..###.
.###..###.
..######..
...####...
....##....
.##.##....
..####.##.
....####..`;

type Grid = number[];
/** Mực là 1, giấy là −1. */
const parse = (text: string): Grid => [...text.replace(/\s/g, '')].map((c) => (c === '#' ? 1 : -1));
const patch = (text: string, cells: [row: number, col: number, ink: boolean][]) => {
  const grid = parse(text);
  for (const [r, c, ink] of cells) grid[r * SIZE + c] = ink ? 1 : -1;
  return grid;
};

export interface Picture { group: string; name: string; grid: Grid }
/** Bốn hình, mỗi hình hai kiểu chi tiết: hình dáng khác nhau nhiều, chi tiết khác nhau ít. */
export const PICTURES: Picture[] = [
  { group: 'mèo', name: 'mèo mở mắt', grid: parse(CAT) },
  { group: 'mèo', name: 'mèo nhắm mắt', grid: patch(CAT, [[4, 2, true], [4, 3, true], [4, 6, true], [4, 7, true]]) },
  { group: 'cá', name: 'cá trơn', grid: parse(FISH) },
  { group: 'cá', name: 'cá có sọc', grid: patch(FISH, [[2, 5, false], [3, 5, false], [4, 5, false], [5, 5, false], [6, 5, false]]) },
  { group: 'nhà', name: 'nhà kín cửa', grid: parse(HOUSE) },
  { group: 'nhà', name: 'nhà mở cửa', grid: patch(HOUSE, [[8, 4, false], [8, 5, false], [9, 4, false], [9, 5, false]]) },
  { group: 'hoa', name: 'hoa có nhuỵ', grid: parse(FLOWER) },
  { group: 'hoa', name: 'hoa đặc', grid: patch(FLOWER, [[2, 4, true], [2, 5, true], [3, 4, true], [3, 5, true]]) },
];
export const GROUPS = [...new Set(PICTURES.map((p) => p.group))];

/** Sau n nắm cát: tranh còn lại bao nhiêu phần, cát chiếm bao nhiêu phần. Bình phương hai số cộng lại bằng 1. */
export const mix = (n: number) => { const angle = (Math.PI / 2) * 0.98 * (n / STEPS); return { keep: Math.cos(angle), sand: Math.sin(angle) }; };

/** Một tờ cát: 100 số ngẫu nhiên theo phân phối chuẩn, chọn bằng seed. */
export function sandSheet(seed: number): Grid {
  let s = (seed * 2654435761) >>> 0;
  const random = () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return Array.from({ length: SIZE * SIZE }, () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random()));
}

/** Xác suất mỗi bức nằm dưới đám cát x, theo công thức Bayes. `group` là câu dặn: chỉ xét tranh thuộc nhóm ấy. */
export function belief(x: Grid, n: number, group?: string): number[] {
  const { keep, sand } = mix(n);
  const score = PICTURES.map((p) => (group && p.group !== group ? -Infinity : -p.grid.reduce((sum, v, i) => sum + (x[i] - keep * v) ** 2, 0) / (2 * Math.max(1e-6, sand ** 2))));
  const top = Math.max(...score), weight = score.map((v) => Math.exp(v - top)), total = weight.reduce((a, b) => a + b, 0);
  return weight.map((w) => w / total);
}
const blend = (weights: number[]): Grid => Array.from({ length: SIZE * SIZE }, (_, i) => PICTURES.reduce((sum, p, k) => sum + weights[k] * p.grid[i], 0));

export interface Guess { weights: number[]; free: Grid; told: Grid; clean: Grid }
/** Đoán tranh sạch. Có câu dặn thì đẩy phần khác biệt do câu dặn lên `push` lần (classifier-free guidance). */
export function guess(x: Grid, n: number, group?: string, push = 1): Guess {
  const open = belief(x, n), asked = group ? belief(x, n, group) : open;
  const weights = open.map((w, k) => w + (group ? push : 0) * (asked[k] - w));
  return { weights, free: blend(open), told: blend(asked), clean: blend(weights) };
}

export interface Frame { n: number; x: Grid; guess: Guess; /** Cát mà máy cho là đang nằm trên tranh. */ sand: Grid }
/** Toàn bộ quá trình vẽ từ một tờ cát: 50 lần đoán rồi rắc lại ít hơn một nắm (DDIM). Phần tử thứ n là lúc còn n nắm. */
export function draw(seed: number, group?: string, push = 1): Frame[] {
  const frames: Frame[] = [];
  let x = sandSheet(seed);
  for (let n = STEPS; n >= 0; n--) {
    const { keep, sand } = mix(n), g = guess(x, n, group, push);
    const noise = n ? x.map((v, i) => (v - keep * g.clean[i]) / sand) : x.map(() => 0);
    frames[n] = { n, x, guess: g, sand: noise };
    if (n) { const next = mix(n - 1); x = g.clean.map((v, i) => next.keep * v + next.sand * noise[i]); }
  }
  return frames;
}
/** Bức mà quá trình vẽ dừng lại ở đó. */
export const landed = (frames: Frame[]) => { const w = frames[1].guess.weights; return PICTURES[w.indexOf(Math.max(...w))]; };
