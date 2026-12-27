// Nghĩ thầm bằng vài vector thay vì viết ra chữ. Số đo lấy từ hai bài báo, mê cung và các vector nhỏ là ví dụ tự đặt.
import { softmax } from '../../_shared/o-ly/kit';

/** PLAR, arXiv:2612.15943, Bảng 1: trung bình trên bộ đề khó, Qwen3-VL-4B, phần trăm giải được. */
export const PUZZLES = { text: 32.1, action: 49.1, coconut: 51.7, plar: 59.6, rl: 66.7, noTeacher: 39.6, noNeck: 47, noAhead: 51.3 } as const;
export const TOKENS = { text: 486, latent: 10 } as const;
/** Bảng 2: đề phải nhớ thứ đã bị che đi. */
export const MEMORY_PUZZLE_DELTA = { baseline: 34.3, withMemoryLatents: 71.5 } as const;
/** Activation Context, arXiv:2612.15697. */
export const CONTEXT = {
  hotpot: { text: { right: 54.4, tokens: 12_100 }, ac: { right: 58, tokens: 1300 } },
  compact: { text: 6.16, ac: 1.09 },
  judge: { text: { right: 77.2, seconds: 43.6 }, ac: { right: 86.6, seconds: 1.45 } },
} as const;
export const totalTrajectoryTokens = (steps: number, tokensPerStep: number) => steps * tokensPerStep;

// ---------- Mê cung 5 × 5, người thầy giải bằng tìm kiếm theo chiều rộng ----------
export const SIZE = 5, START = 20, GOAL = 4, AHEAD = 4;
export const WALLS = [6, 7, 11, 13, 16, 18, 22];
const NEXT = [[0, 1], [-1, 0], [0, -1], [1, 0]] as const;
/** Đường ngắn nhất từ đầu tới đích, kể cả hai đầu; null nếu bí. */
export function solve(walls: ReadonlySet<number>, start = START, goal = GOAL): number[] | null {
  const from = new Map<number, number>([[start, -1]]), queue = [start];
  while (queue.length) {
    const at = queue.shift()!;
    if (at === goal) { const path = [at]; while (from.get(path[0])! >= 0) path.unshift(from.get(path[0])!); return path; }
    for (const [dr, dc] of NEXT) { const r = Math.floor(at / SIZE) + dr, c = at % SIZE + dc, to = r * SIZE + c; if (r < 0 || c < 0 || r >= SIZE || c >= SIZE || walls.has(to) || from.has(to)) continue; from.set(to, at); queue.push(to); }
  }
  return null;
}
/** Chỗ đứng sau j nước nếu đi theo lời giải của thầy. */
export const after = (path: number[] | null, j: number) => (path ? path[Math.min(j, path.length - 1)] : START);

/** Bước ra tay nhìn vào chữ và vào mười số thầm: điểm thô, có hoặc không che phần chữ. */
export const attend = (raw: readonly number[], masked: boolean) => softmax(raw.map((x, i) => (masked && i === 0 ? -Infinity : x)));

/** Ba cửa đưa tin vào mô hình, vector hai chiều. */
export const GATES = { question: [1, 2], note: [9, 8], stream: [3, 4], push: [2, -1], keys: [[0, 1], [1, 0]], values: [[10, 20], [5, 1]] };
