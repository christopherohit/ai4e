/** Căn phòng 12 × 8 ô nhìn từ trên xuống: bắn tia laser, đếm tia, rồi để "thầy" điền phần khuất bằng khuôn đồ đạc. */
export const COLS = 12, ROWS = 8, RAYS = 180;
export type Kind = 'ghế dài' | 'bàn' | 'tủ' | 'đôn';
export interface Thing { kind: Kind; r: number; c: number; h: number; w: number }
/** Khuôn học từ nhà búp bê: chiều sâu và chiều rộng, tính bằng ô. */
export const MOULDS: Record<Kind, [number, number]> = { đôn: [1, 1], tủ: [1, 3], bàn: [2, 2], 'ghế dài': [2, 4] };
export const ROOM: Thing[] = [
  { kind: 'ghế dài', r: 1, c: 4, h: 2, w: 4 },
  { kind: 'bàn', r: 5, c: 5, h: 2, w: 2 },
  { kind: 'tủ', r: 3, c: 11, h: 3, w: 1 },
  { kind: 'đôn', r: 6, c: 1, h: 1, w: 1 },
];
export type Spot = readonly [r: number, c: number];
export const key = (r: number, c: number) => r * COLS + c;
const covers = (t: { r: number; c: number; h: number; w: number }, r: number, c: number) => r >= t.r && r < t.r + t.h && c >= t.c && c < t.c + t.w;
export const thingAt = (r: number, c: number) => ROOM.find((t) => covers(t, r, c));
const cellsOf = (t: { r: number; c: number; h: number; w: number }) => Array.from({ length: t.h * t.w }, (_, i) => key(t.r + Math.floor(i / t.w), t.c + (i % t.w)));
export const TRUTH = new Set(ROOM.flatMap(cellsOf));

export interface Ray { from: Spot; to: [number, number]; hit: boolean }
/** Với mỗi ô: bao nhiêu tia dừng ở đó, bao nhiêu tia đi xuyên qua. Không tia nào là "chưa biết". */
export function scan(stations: Spot[]) {
  const stop = new Array<number>(ROWS * COLS).fill(0), pass = new Array<number>(ROWS * COLS).fill(0), rays: Ray[] = [];
  for (const [r0, c0] of stations) for (let i = 0; i < RAYS; i++) {
    const angle = (i + 0.5) * 2 * Math.PI / RAYS, dy = Math.sin(angle), dx = Math.cos(angle);
    let y = r0 + 0.5, x = c0 + 0.5, seen = -1, hit = false;
    for (;;) {
      y += dy * 0.02; x += dx * 0.02;
      if (y < 0 || x < 0 || y >= ROWS || x >= COLS) break;
      const cell = key(Math.floor(y), Math.floor(x));
      if (TRUTH.has(cell)) { stop[cell]++; hit = true; break; }
      if (cell !== seen) { pass[cell]++; seen = cell; }
    }
    rays.push({ from: [r0 + 0.5, c0 + 0.5], to: [y, x], hit });
  }
  return { stop, pass, rays, unknown: stop.map((s, i) => s + pass[i] === 0) };
}
type Scan = ReturnType<typeof scan>;

/** Các mảng ô chạm tia dính liền nhau: mỗi mảng là một món đồ chưa rõ hình. */
function clumps(stop: number[]) {
  const left = new Set(stop.flatMap((n, i) => (n ? [i] : []))), out: number[][] = [];
  while (left.size) {
    const list = [[...left][0]]; left.delete(list[0]);
    for (const cell of list) for (const next of [cell - COLS, cell + COLS, cell % COLS ? cell - 1 : -1, cell % COLS < COLS - 1 ? cell + 1 : -1]) if (left.delete(next)) list.push(next);
    out.push(list);
  }
  return out;
}
export interface Guess { kind: Kind; cells: number[]; seen: number[]; ways: number }
/** Thầy: với mỗi mảng, tìm khuôn nhỏ nhất phủ hết ô chạm tia mà không đè lên ô tia đã đi xuyên qua. Có ảnh thì biết sẵn đó là món gì. */
export function complete({ stop, pass }: Scan, photo: boolean): Guess[] {
  return clumps(stop).map((seen) => {
    const real = thingAt(Math.floor(seen[0] / COLS), seen[0] % COLS)!.kind;
    const fits = (Object.keys(MOULDS) as Kind[]).filter((kind) => !photo || kind === real).flatMap((kind) => {
      const [a, b] = MOULDS[kind], turns = a === b ? [[a, b]] : [[a, b], [b, a]];
      return turns.flatMap(([h, w]) => Array.from({ length: Math.max(0, ROWS - h + 1) * Math.max(0, COLS - w + 1) }, (_, i) => cellsOf({ r: Math.floor(i / (COLS - w + 1)), c: i % (COLS - w + 1), h, w })).map((cells) => ({ kind, cells })));
    }).filter(({ cells }) => seen.every((x) => cells.includes(x)) && cells.every((x) => pass[x] === 0 && (stop[x] === 0 || seen.includes(x))));
    const area = Math.min(...fits.map((f) => f.cells.length)), best = fits.filter((f) => f.cells.length === area);
    return best.length ? { ...best[0], seen, ways: best.length } : { kind: real, cells: seen, seen, ways: 0 };
  });
}
/** Đúng, thừa, thiếu; rồi độ chuẩn, độ phủ và điểm F. */
export function grade(painted: Iterable<number>) {
  const mine = new Set(painted), right = [...mine].filter((x) => TRUTH.has(x)).length, extra = mine.size - right, missing = TRUTH.size - right;
  const precision = mine.size ? right / mine.size : 0, recall = right / TRUTH.size;
  return { right, extra, missing, precision, recall, f: precision + recall ? 2 * precision * recall / (precision + recall) : 0 };
}
/** Số đo của bài báo (Bảng 4, độ phân giải 1024): phần bề mặt lệch dưới 2 cm và 5 cm, và khoảng lệch trung bình. */
export const PAPER = { toy: { f2: 67.2, f5: 90.8, cd: 3.3 }, real: { f2: 69.6, f5: 92.6, cd: 3.05 } };
